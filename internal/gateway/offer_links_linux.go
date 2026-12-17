//go:build linux

package gateway

import (
	"bytes"
	"context"
	"errors"
	"html/template"
	"io"
	"net"
	"net/http"
	"net/url"
	"path"
	"strconv"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/publication"
	"github.com/open-habitat/open-habitat/internal/udssecure"
)

// A public file offer (public-file-offers) is read on its address's content
// host like a public view, under the same checks, relay slots and daily
// budgets (viewLinkServe). An offer has no HTML of its own, so the content
// root is a page this gateway writes: the offer's title, its files with
// images, video and audio shown, a table's or text's beginning for a
// one-file offer, and every file and the whole offer downloadable. The page
// runs no script. Its offered names are agent data, escaped as text. The
// daemon is asked only through its fixed routes of the one offer the
// reservation names (/api/v1/file-offers/<id>, /files/<path>, /zip), never
// with an ID or anything else the reader chose; the reader's path picks a
// file inside that offer, which the daemon opens beneath it without
// following a link. What the page shows is the frozen copy alone, never the
// offer's conversation or workspace.
//
//	/<token>/           the page
//	/<token>/f/<path>   one file: images, video and audio by type, else a download
//	/<token>/d/<path>   one file as a download
//	/<token>/zip        the whole offer as one zip

// daemonGet makes one GET to target's daemon. The caller closes the body.
func (a *Auth) daemonGet(ctx context.Context, target Identity, p string, header http.Header) (*http.Response, error) {
	if a.snapshotDial == nil && udssecure.Mapped(target.Socket, target.UID) != nil {
		return nil, errors.New("daemon socket not mapped")
	}
	transport := &http.Transport{
		DisableKeepAlives:      true,
		MaxResponseHeaderBytes: 16 << 10,
		DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
			return a.dialDaemon(ctx, target)
		},
	}
	out := &url.URL{Scheme: "http", Host: "unix", Path: p}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, out.String(), http.NoBody)
	if err != nil {
		return nil, err
	}
	for k, v := range header {
		req.Header[k] = v
	}
	res, err := transport.RoundTrip(req)
	if err != nil {
		transport.CloseIdleConnections()
		return nil, err
	}
	return res, nil
}

// offerLinkServe is a public offer's content host below its token (base).
// The caller has checked the publication and holds a relay slot. Everything
// here comes from the record of what was published (rec): the page's
// title and files, and only bytes that still match them.
func (a *Auth) offerLinkServe(w http.ResponseWriter, r *http.Request, l viewAddress, rec *publication.Record, base string) {
	a.frozenOfferServe(w, r, l, rec, base, func(n int64) bool { return a.chargeViewLink(l.ID, n) }, "'none'")
}

func (a *Auth) frozenOfferServe(w http.ResponseWriter, r *http.Request, l viewAddress, rec *publication.Record, base string, charge func(int64) bool, framer string) {
	rest := strings.TrimPrefix(r.URL.Path, base)
	raw := strings.ToUpper(r.URL.RawPath)
	// An encoded separator would make one name two path segments.
	if strings.Contains(raw, "%2F") || strings.Contains(raw, "%5C") {
		viewFailure(w, r, 404, viewFileMissing)
		return
	}
	pub := &publicRead{
		charge: charge,
		fail: func(status int) {
			switch status {
			case 404:
				viewFailure(w, r, 404, viewFileMissing)
			case 409:
				viewFailure(w, r, 409, viewChanged)
			case 429:
				viewFailure(w, r, 429, viewLinkDailyLimit)
			default:
				viewFailure(w, r, 503, viewUnavailable)
			}
		},
	}
	switch {
	case rest == "/":
		a.offerPage(w, r, l, rec, pub, framer)
	case rest == "/zip":
		a.frozenOfferZip(w, r, l, rec, pub)
	case strings.HasPrefix(rest, "/f/") && publication.ValidOfferPath(rest[3:]):
		a.frozenOfferFile(w, r, l, rec, rest[3:], "inline", pub)
	case strings.HasPrefix(rest, "/d/") && publication.ValidOfferPath(rest[3:]):
		a.frozenOfferFile(w, r, l, rec, rest[3:], "download", pub)
	default:
		viewFailure(w, r, 404, viewFileMissing)
	}
}

// frozenStatus is the content host's status for a published file that
// cannot be read as published.
func (a *Auth) frozenStatus(err error, id string) int {
	if errors.Is(err, publication.ErrChanged) {
		if a.log != nil {
			a.log.Warn("view_relay", "outcome", "rejected", "reason", "published_content_changed", "link", id)
		}
		return 409
	}
	return 503
}

// publicFileHeaders are a public offer file's or zip's headers.
func (a *Auth) publicFileHeaders(w http.ResponseWriter, r *http.Request, rel, mode, zipName string) {
	h := w.Header()
	// On the shared public link host 'self' would be every public address;
	// a public file may show only its own address's files.
	h.Set("Content-Security-Policy", publicFileCSP(a.viewSelf(r)))
	h.Set("X-Content-Type-Options", "nosniff")
	h.Set("Cache-Control", "no-store")
	h.Set("Referrer-Policy", "no-referrer")
	kind, inline := fileInlineTypes[strings.ToLower(path.Ext(rel))]
	switch {
	case mode == "zip":
		h.Set("Content-Type", "application/zip")
		// A public page has an opaque origin, so no download attribute
		// names the archive: the response does.
		h.Set("Content-Disposition", attachmentDisposition(zipName))
	case mode == "inline" && inline:
		h.Set("Content-Type", kind)
		h.Set("Content-Disposition", "inline")
	default:
		h.Set("Content-Type", "application/octet-stream")
		h.Set("Content-Disposition", attachmentDisposition(path.Base(rel)))
	}
}

// deadlineWriter bounds each write, so a reader that stops reading does not
// hold the address's relay slot; the server sets no write timeout.
type deadlineWriter struct {
	w http.ResponseWriter
	c *http.ResponseController
}

func (d deadlineWriter) Write(p []byte) (int, error) {
	if err := d.c.SetWriteDeadline(time.Now().Add(30 * time.Second)); err != nil && !errors.Is(err, http.ErrNotSupported) {
		return 0, err
	}
	n, err := d.w.Write(p)
	if err == nil {
		// Even a short first part must reach the browser while the rest
		// is still being read.
		if ferr := d.c.Flush(); ferr != nil && !errors.Is(ferr, http.ErrNotSupported) {
			err = ferr
		}
	}
	return n, err
}

// frozenOfferFile is one published file, whole or the one range asked for,
// images, video and audio by type for inline and everything else a
// download.
func (a *Auth) frozenOfferFile(w http.ResponseWriter, r *http.Request, l viewAddress, rec *publication.Record, rel, mode string, pub *publicRead) {
	f, ok := rec.File(rel)
	if !ok {
		pub.fail(404)
		return
	}
	from, to, partial, satisfiable := frozenRange(r, f.Bytes)
	h := w.Header()
	if !satisfiable {
		a.publicFileHeaders(w, r, rel, mode, "")
		h.Set("Content-Range", "bytes */"+strconv.FormatInt(f.Bytes, 10))
		w.WriteHeader(http.StatusRequestedRangeNotSatisfiable)
		return
	}
	var src io.Reader = http.NoBody
	if r.Method == http.MethodGet {
		ctx, cancel := context.WithTimeout(r.Context(), 30*time.Minute)
		defer cancel()
		z, closer, err := publication.Open(ctx, a.publicationDaemon(l.Owner), l.publicationKey(), f, from, to)
		if err != nil {
			pub.fail(a.frozenStatus(err, l.ID))
			return
		}
		defer closer.Close()
		if !pub.charge(to - from) {
			if a.log != nil {
				a.log.Warn("file_relay", "outcome", "rejected", "reason", "daily_budget")
			}
			pub.fail(429)
			return
		}
		src = z
	}
	a.publicFileHeaders(w, r, rel, mode, "")
	h.Set("Accept-Ranges", "bytes")
	h.Set("Content-Length", strconv.FormatInt(to-from, 10))
	status := http.StatusOK
	if partial {
		status = http.StatusPartialContent
		h.Set("Content-Range", "bytes "+strconv.FormatInt(from, 10)+"-"+strconv.FormatInt(to-1, 10)+"/"+strconv.FormatInt(f.Bytes, 10))
	}
	w.WriteHeader(status)
	if r.Method != http.MethodGet {
		return
	}
	if n, err := io.Copy(deadlineWriter{w, http.NewResponseController(w)}, src); err != nil || n != to-from {
		// A cut or changed stream must not look complete.
		panic(http.ErrAbortHandler)
	}
}

// frozenOfferZip is the whole published offer as one stored zip, written
// here from the published files as they are read, each checked like a
// single file. A file that no longer matches cuts the download, so it is a
// failed one rather than a different archive.
func (a *Auth) frozenOfferZip(w http.ResponseWriter, r *http.Request, l viewAddress, rec *publication.Record, pub *publicRead) {
	size := publication.ZipSize(rec)
	ctx, cancel := context.WithTimeout(r.Context(), 30*time.Minute)
	defer cancel()
	daemon, key := a.publicationDaemon(l.Owner), l.publicationKey()
	var first io.Reader
	var firstCloser io.Closer = io.NopCloser(nil)
	defer func() { firstCloser.Close() }()
	if r.Method == http.MethodGet {
		// The first file is checked before anything is sent, so a changed
		// offer is refused with a page that says so.
		f := rec.Files[0]
		z, closer, err := publication.Open(ctx, daemon, key, f, 0, f.Bytes)
		if err != nil {
			pub.fail(a.frozenStatus(err, l.ID))
			return
		}
		first, firstCloser = z, closer
		if !pub.charge(size) {
			if a.log != nil {
				a.log.Warn("file_relay", "outcome", "rejected", "reason", "daily_budget")
			}
			pub.fail(429)
			return
		}
	}
	a.publicFileHeaders(w, r, "", "zip", offerZipName(rec.Folder, rec.Title))
	w.Header().Set("Content-Length", strconv.FormatInt(size, 10))
	w.WriteHeader(http.StatusOK)
	if r.Method != http.MethodGet {
		return
	}
	if err := publication.WriteZip(ctx, daemon, key, rec, deadlineWriter{w, http.NewResponseController(w)}, first, firstCloser); err != nil {
		a.frozenStatus(err, l.ID)
		panic(http.ErrAbortHandler)
	}
}

func offerGone(w http.ResponseWriter, r *http.Request, status int) {
	if status == 404 {
		viewFailure(w, r, 404, viewShareGone)
	} else {
		viewFailure(w, r, 503, viewUnavailable)
	}
}

// offerZipName is the downloaded archive's name: the folder's or the
// title's, without separators.
func offerZipName(folder, title string) string {
	name := folder
	if name == "" {
		name = title
	}
	name = strings.TrimSpace(strings.Map(func(c rune) rune {
		if c < 0x20 || c == 0x7f || strings.ContainsRune(`/\:*?"<>|`, c) {
			return '_'
		}
		return c
	}, name))
	if name == "" {
		name = "files"
	}
	return name + ".zip"
}

// offerPageCSP: the page is plain HTML. It runs nothing, may only show the
// offer's own images and media from this host, and may start downloads,
// which a sandbox otherwise blocks.
func offerPageCSP(self, framer string) string {
	return "sandbox allow-downloads; default-src 'none'; img-src " + self + "; media-src " + self + "; style-src 'unsafe-inline'; frame-ancestors " + framer + "; form-action 'none'; base-uri 'none'"
}

type offerPageText struct {
	lang, files, file, download, downloadAll, beginning, empty string
	sizes                                                      [4]string
}

var offerPageTexts = map[string]offerPageText{
	"fi": {lang: "fi", files: "tiedostoa", file: "tiedosto", download: "Lataa", downloadAll: "Lataa kaikki (.zip)", beginning: "Tiedostosta näytetään vain alku.", empty: "Tiedosto on tyhjä.", sizes: [4]string{"t", "kt", "Mt", "Gt"}},
	"en": {lang: "en", files: "files", file: "file", download: "Download", downloadAll: "Download all (.zip)", beginning: "Only the beginning of the file is shown.", empty: "The file is empty.", sizes: [4]string{"B", "KB", "MB", "GB"}},
}

func (t offerPageText) size(n int64) string {
	if n < 1024 {
		return strconv.FormatInt(n, 10) + " " + t.sizes[0]
	}
	if n < 1024*1024 {
		return strconv.FormatInt((n+512)/1024, 10) + " " + t.sizes[1]
	}
	unit, d := 2, float64(1024*1024)
	if n >= 1024*1024*1024 {
		unit, d = 3, float64(1024*1024*1024)
	}
	s := strconv.FormatFloat(float64(n)/d, 'f', 1, 64)
	s = strings.TrimSuffix(s, ".0")
	if t.lang == "fi" {
		s = strings.Replace(s, ".", ",", 1)
	}
	return s + " " + t.sizes[unit]
}

type offerPageItem struct {
	Name, Facts, Kind string
	Inline, Download  string
}

type offerPage struct {
	Lang, Title, Facts, Folder string
	DownloadLabel, AllLabel    string
	Items                      []offerPageItem
	Zip                        bool
	Table                      [][]string
	Text                       string
	Note                       string
}

var offerPageTemplate = template.Must(template.New("offer").Parse(`<!doctype html>
<html lang="{{.Lang}}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>{{.Title}}</title>
<style>
:root{color-scheme:light dark;--fg:#1d1d1f;--muted:#6b6b70;--line:#d9d9de;--bg:#fbfbfc;--card:#fff;--accent:#2f5bd3}
@media (prefers-color-scheme:dark){:root{--fg:#ececf0;--muted:#a0a0a8;--line:#3a3a40;--bg:#17171a;--card:#202024;--accent:#8aa8ff}}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:960px;margin:0 auto;padding:24px 16px 48px}
h1{font-size:22px;margin:0 0 4px;overflow-wrap:anywhere}
.facts{color:var(--muted);margin:0 0 16px}
a{color:var(--accent)}
.all{display:inline-block;margin:0 0 16px}
ul{list-style:none;margin:0;padding:0;display:grid;gap:12px}
li{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px}
.name{font-weight:600;overflow-wrap:anywhere}
.row{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline}
.row .facts{margin:0}
img,video{display:block;max-width:100%;max-height:70vh;margin:8px 0 0;border-radius:6px}
audio{display:block;width:100%;margin:8px 0 0}
.table{overflow:auto;margin:8px 0 0;max-height:70vh}
table{border-collapse:collapse;font-size:13px}
td{border:1px solid var(--line);padding:3px 8px;white-space:pre;max-width:24em;overflow:hidden;text-overflow:ellipsis}
tr:first-child td{font-weight:600}
pre{margin:8px 0 0;overflow:auto;max-height:70vh;font:13px/1.45 ui-monospace,monospace;white-space:pre-wrap;overflow-wrap:anywhere}
.note{color:var(--muted);font-size:13px;margin:6px 0 0}
</style></head>
<body><main>
<h1>{{.Title}}</h1>
<p class="facts">{{.Facts}}</p>
{{if .Zip}}<a class="all" href="zip">{{.AllLabel}}</a>{{end}}
<ul>
{{- range .Items}}
<li><div class="row"><span class="name">{{.Name}}</span><span class="facts">{{.Facts}}</span><a href="{{.Download}}">{{$.DownloadLabel}}</a></div>
{{- if eq .Kind "image"}}<a href="{{.Inline}}"><img src="{{.Inline}}" alt="{{.Name}}" loading="lazy"></a>
{{- else if eq .Kind "video"}}<video controls preload="metadata" src="{{.Inline}}"></video>
{{- else if eq .Kind "audio"}}<audio controls preload="none" src="{{.Inline}}"></audio>
{{- end}}
{{- if $.Table}}<div class="table"><table>{{range $.Table}}<tr>{{range .}}<td>{{.}}</td>{{end}}</tr>{{end}}</table></div>{{end}}
{{- if $.Text}}<pre>{{$.Text}}</pre>{{end}}
{{- if $.Note}}<p class="note">{{$.Note}}</p>{{end}}
</li>
{{- end}}
</ul>
</main></body></html>
`))

func offerHref(prefix, rel string) string {
	return (&url.URL{Path: prefix + rel}).EscapedPath()
}

// offerPage writes the offer's page. Its own bytes and a preview's read
// come out of the address's daily budget like any file.
func (a *Auth) offerPage(w http.ResponseWriter, r *http.Request, l viewAddress, rec *publication.Record, pub *publicRead, framer string) {
	// A removed offer reads as gone; one that exists shows what was
	// published, whatever its manifest says now.
	if status := publication.ItemStatus(r.Context(), a.publicationDaemon(l.Owner), l.publicationKey()); status != 200 {
		offerGone(w, r, status)
		return
	}
	t := offerPageTexts[viewLanguage(r)]
	count := t.files
	if len(rec.Files) == 1 {
		count = t.file
	}
	page := offerPage{Lang: t.lang, Title: rec.Title, DownloadLabel: t.download, AllLabel: t.downloadAll, Zip: len(rec.Files) > 1}
	page.Facts = strconv.Itoa(len(rec.Files)) + " " + count + " · " + t.size(rec.Bytes())
	if rec.Folder != "" {
		page.Facts = rec.Folder + "/ · " + page.Facts
	}
	for _, item := range rec.Files {
		kind := ""
		if mime, ok := fileInlineTypes[strings.ToLower(path.Ext(item.Path))]; ok {
			kind, _, _ = strings.Cut(mime, "/")
		}
		page.Items = append(page.Items, offerPageItem{Name: item.Path, Facts: t.size(item.Bytes), Kind: kind, Inline: offerHref("f/", item.Path), Download: offerHref("d/", item.Path)})
	}
	// A one-file table or text shows its beginning; anything larger is
	// one download away.
	if one := rec.Files[0]; len(rec.Files) == 1 && r.Method == http.MethodGet {
		switch one.Kind {
		case "csv", "text", "code", "markdown":
			n := publication.PreviewSize(one)
			if n != 0 && !pub.charge(n) {
				break
			}
			text, more, ok := publication.Preview(r.Context(), a.publicationDaemon(l.Owner), l.publicationKey(), one)
			switch {
			case !ok:
			case text == "":
				page.Note = t.empty
			case one.Kind == "csv":
				page.Table = publication.PreviewTable(text)
			default:
				page.Text = text
			}
			if ok && more {
				page.Note = t.beginning
			}
		}
	}
	var body bytes.Buffer
	if err := offerPageTemplate.Execute(&body, page); err != nil {
		viewFailure(w, r, 503, viewUnavailable)
		return
	}
	if r.Method == http.MethodGet && !pub.charge(int64(body.Len())) {
		viewFailure(w, r, 429, viewLinkDailyLimit)
		return
	}
	h := w.Header()
	h.Set("Content-Security-Policy", offerPageCSP(a.viewSelf(r), framer))
	h.Set("Content-Type", "text/html; charset=utf-8")
	h.Set("Content-Language", t.lang)
	h.Set("Content-Length", strconv.Itoa(body.Len()))
	// A reader that stops reading must not hold the address's relay slot;
	// the server sets no write timeout.
	if err := http.NewResponseController(w).SetWriteDeadline(time.Now().Add(30 * time.Second)); err != nil && !errors.Is(err, http.ErrNotSupported) {
		viewFailure(w, r, 503, viewUnavailable)
		return
	}
	w.WriteHeader(200)
	if r.Method == http.MethodGet {
		_, _ = w.Write(body.Bytes())
	}
}

// viewLanguage is the content hosts' language: Finnish for a first browser
// language fi*, English otherwise. They have no session with a choice.
func viewLanguage(r *http.Request) string {
	first, _, _ := strings.Cut(r.Header.Get("Accept-Language"), ",")
	first, _, _ = strings.Cut(first, ";")
	if tag := strings.ToLower(strings.TrimSpace(first)); tag == "fi" || strings.HasPrefix(tag, "fi-") {
		return "fi"
	}
	return "en"
}
