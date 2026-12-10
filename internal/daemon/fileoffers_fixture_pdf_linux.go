package daemon

import (
	"bytes"
	"encoding/base64"
	"fmt"
)

// A red panel on a black page, either vector or a synthetic JPEG 2000 image.
func fixtureOfferPDF(scan bool) []byte {
	paint := "0 g 0 0 160 160 re f\n"
	resources := "<< >>"
	if scan {
		paint += "q 80 0 0 80 40 40 cm /Im0 Do Q\n"
		resources = "<< /XObject << /Im0 5 0 R >> >>"
	} else {
		paint += ".88 .25 .19 rg 40 40 80 80 re f\n"
	}
	objects := []string{
		"<< /Type /Catalog /Pages 2 0 R >>",
		"<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
		"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 160 160] /Resources " + resources + " /Contents 4 0 R >>",
		fmt.Sprintf("<< /Length %d >>\nstream\n%sendstream", len(paint), paint),
	}
	if scan {
		// Generated with convert -size 16x16 xc:'#e04030' -colorspace sRGB j2k:-
		image, _ := base64.StdEncoding.DecodeString("/0//UQAvAAAAAAAQAAAAEAAAAAAAAAAAAAAAEAAAABAAAAAAAAAAAAADDwEBDwEBDwEB/1IADAAAAAEBBAQEAAH/XAAQQICIiJCIiJCIiJCIiJD/ZAAlAAFDcmVhdGVkIGJ5IE9wZW5KUEVHIHZlcnNpb24gMi41LjD/kAAKAAAAAAAwAAH/k8P/AAGACC5/w/8AAQAHl9/4kBgC1geAgICAgICAgICAgID/2Q==")
		objects = append(objects, fmt.Sprintf("<< /Type /XObject /Subtype /Image /Width 16 /Height 16 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /JPXDecode /Length %d >>\nstream\n%s\nendstream", len(image), image))
	}
	var pdf bytes.Buffer
	pdf.WriteString("%PDF-1.7\n")
	offsets := make([]int, len(objects))
	for i, object := range objects {
		offsets[i] = pdf.Len()
		fmt.Fprintf(&pdf, "%d 0 obj\n%s\nendobj\n", i+1, object)
	}
	xref := pdf.Len()
	fmt.Fprintf(&pdf, "xref\n0 %d\n0000000000 65535 f \n", len(objects)+1)
	for _, offset := range offsets {
		fmt.Fprintf(&pdf, "%010d 00000 n \n", offset)
	}
	fmt.Fprintf(&pdf, "trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n", len(objects)+1, xref)
	return pdf.Bytes()
}
