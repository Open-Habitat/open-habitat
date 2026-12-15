# Kopioitava teksti keskustelussa · kopiointi · 15.12.2026

Issue `proto-copy-to-clipboard`. Agentti antaa tekstin, jonka ihminen liittää
muualle. Akseli: **kuinka paljon kopioitavasta näkyy ennen painallusta**.

- **1 · Auki**: koko teksti otsikoituna lohkona, Kopioi lohkon yläreunassa,
  silmä-painike näyttää välilyönnit (· → ¶). Epäonnistuessa näkyvä teksti
  valitaan ja ohje kertoo ⌘C/Ctrl+C.
- **2 · Kahva**: yksi rivi (otsikko, laji, rivimäärä, Näytä, Kopioi).
  Vahvistus korvaa rivin metatiedon hetkeksi. Epäonnistuessa rivin alle
  avautuu valittu tekstikenttä.
- **3 · Tarkista**: kolme ensimmäistä riviä ja Kopioi…; painallus avaa
  tarkistusikkunan (puhelimessa alalevy), jossa välilyönnit ja rivin lopun
  välilyönnit näkyvät. Vahvistus sulkee ikkunan; epäonnistuessa ikkuna näyttää
  merkitsemättömän tekstin valittuna, koska merkit eivät saa kopioitua.

Tapaukset: lyhyt komento, 30-rivinen YAML (sisennykset ja rivin lopun
välilyönnit merkitseviä) ja salaisuus. Salaisuutta ei kopioida eikä näytetä:
agentti antaa komennon, joka kysyy avaimen ihmisen omassa päätteessä
(`read -rs`), ja kortti sanoo sen. Uutta salaisuuksien säilytystä ei ole.

Leikepöytä on simuloitu: Leikepöytä-säädin (Toimii / Estetty) ratkaisee
painalluksen tuloksen, eikä lupaa kysytä. Pääkuva on sivulla itsessään
(työpöydällä keskustelupalsta, puhelimessa koko leveys); leveällä ruudulla
sen vieressä on sama tila 390 px:n `srcdoc`-kehyksessä. Kaikki sisältö on
keksittyä.
