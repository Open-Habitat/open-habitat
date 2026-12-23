//go:build linux

package ironproxy

import (
	"crypto/ed25519"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/pem"
	"math/big"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"time"
)

// The decision service's listener. Loopback alone names nobody, so iron must
// present a client certificate made for this run and verifies the server
// against the same run's CA. The CA key never leaves this function, and a
// restart makes all three anew: a certificate from an earlier run opens
// nothing.

func (d Dir) decisionCA() string   { return filepath.Join(string(d), "decision-ca.crt") }
func (d Dir) decisionCert() string { return filepath.Join(string(d), "decision-client.crt") }
func (d Dir) decisionKey() string  { return filepath.Join(string(d), "decision-client.key") }

// writePrivate replaces a file only iron's own account reads. Unlike
// writeFile it gives the gateway's group nothing.
func (d Dir) writePrivate(path string, data []byte) error {
	rel, err := d.rel(path)
	if err != nil {
		return err
	}
	root, err := os.OpenRoot(string(d))
	if err != nil {
		return err
	}
	defer root.Close()
	tmp := rel + ".new"
	_ = root.Remove(tmp)
	f, err := root.OpenFile(tmp, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return err
	}
	defer root.Remove(tmp)
	if err = f.Chmod(0600); err == nil {
		_, err = f.Write(data)
	}
	if cerr := f.Close(); err == nil {
		err = cerr
	}
	if err != nil {
		return err
	}
	return root.Rename(tmp, rel)
}

// listenDecision binds the service on a loopback port of its own choosing and
// leaves iron's client certificate in the state directory.
func listenDecision(dir Dir) (net.Listener, error) {
	cfg, err := decisionTLS(dir)
	if err != nil {
		return nil, err
	}
	return tls.Listen("tcp", "127.0.0.1:0", cfg)
}

func decisionTLS(dir Dir) (*tls.Config, error) {
	caPub, caKey, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		return nil, err
	}
	now := time.Now()
	template := func(serial int64, name string) *x509.Certificate {
		return &x509.Certificate{SerialNumber: big.NewInt(serial), Subject: pkix.Name{CommonName: name},
			NotBefore: now.Add(-time.Hour), NotAfter: now.AddDate(20, 0, 0), BasicConstraintsValid: true}
	}
	caTmpl := template(1, "Open Habitat site API decisions")
	caTmpl.IsCA, caTmpl.KeyUsage = true, x509.KeyUsageCertSign
	caDER, err := x509.CreateCertificate(rand.Reader, caTmpl, caTmpl, caPub, caKey)
	if err != nil {
		return nil, err
	}
	ca, err := x509.ParseCertificate(caDER)
	if err != nil {
		return nil, err
	}
	leaf := func(serial int64, name string, usage x509.ExtKeyUsage) (der, keyDER []byte, key ed25519.PrivateKey, err error) {
		pub, key, err := ed25519.GenerateKey(rand.Reader)
		if err != nil {
			return nil, nil, nil, err
		}
		tmpl := template(serial, name)
		tmpl.KeyUsage, tmpl.ExtKeyUsage = x509.KeyUsageDigitalSignature, []x509.ExtKeyUsage{usage}
		tmpl.IPAddresses = []net.IP{net.IPv4(127, 0, 0, 1)}
		if der, err = x509.CreateCertificate(rand.Reader, tmpl, ca, pub, caKey); err != nil {
			return nil, nil, nil, err
		}
		keyDER, err = x509.MarshalPKCS8PrivateKey(key)
		return der, keyDER, key, err
	}
	serverDER, _, serverKey, err := leaf(2, "decision service", x509.ExtKeyUsageServerAuth)
	if err != nil {
		return nil, err
	}
	clientDER, clientKeyDER, _, err := leaf(3, "iron", x509.ExtKeyUsageClientAuth)
	if err != nil {
		return nil, err
	}
	block := func(kind string, der []byte) []byte { return pem.EncodeToMemory(&pem.Block{Type: kind, Bytes: der}) }
	for path, data := range map[string][]byte{dir.decisionCA(): block("CERTIFICATE", caDER), dir.decisionCert(): block("CERTIFICATE", clientDER), dir.decisionKey(): block("PRIVATE KEY", clientKeyDER)} {
		if err = dir.writePrivate(path, data); err != nil {
			return nil, err
		}
	}
	pool := x509.NewCertPool()
	pool.AddCert(ca)
	return &tls.Config{
		MinVersion: tls.VersionTLS13, NextProtos: []string{"h2"}, ClientAuth: tls.RequireAndVerifyClientCert, ClientCAs: pool,
		Certificates: []tls.Certificate{{Certificate: [][]byte{serverDER}, PrivateKey: serverKey}},
	}, nil
}

// serveDecisions answers iron on l until l is closed.
func serveDecisions(l net.Listener, decide func(decisionRequest) decisionReply) *http.Server {
	s := &http.Server{Handler: decisionHandler(decide), ReadHeaderTimeout: 10 * time.Second, IdleTimeout: 5 * time.Minute}
	go func() { _ = s.Serve(l) }()
	return s
}
