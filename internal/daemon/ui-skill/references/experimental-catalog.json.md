# Experimental feature catalog

Generated from internal/experimental/catalog.json; do not edit.

```json
{
  "features": [
    { "id": "rewind-conversation", "landed": true },
    { "id": "multiplayer", "landed": true },
    { "id": "rail-state-motion", "landed": true },
    { "id": "workspace-header-c2a", "landed": true },
    { "id": "agent-agent-messages", "landed": true },
    { "id": "scheduled-runs", "landed": true },
    { "id": "iprally-connect", "landed": true }
  ],
  "fi": {
    "features": {
      "rewind-conversation": {
        "name": "Palaa tähän",
        "desc": "Palaa aiempaan viestiisi samassa keskustelussa. Voit palauttaa myös tiedostot, joita agentti muutti sen jälkeen, tai pelkät tiedostot.",
        "where": "Oman viestisi ⋯-valikossa. Vahvistus avautuu kirjoituskentän yläpuolelle, ja viestisi palaa kenttään muutettavaksi.",
        "shows": "Mitä jää sivuun ja mitkä tiedostot palautuvat. Korvattu jatko jää keskusteluun riviksi, josta voit avata sen tai jatkaa siitä tiedostoineen.",
        "needs": "Tiedostot palautuvat viesteistä, jotka lähetit ominaisuuden ollessa päällä. Agentin muokkaamien tiedostojen kaikki myöhemmät muutokset korvataan, myös omasi. Nykyinen sisältö tallennetaan ensin, jotta voit perua palautuksen. Vain komennoilla muutetut tiedostot jäävät ennalleen. Kopiot tiedostoista jäävät omalle tilillesi.",
        "caption": "Oman viestin valikko"
      },
      "multiplayer": {
        "name": "Muut ihmiset keskustelussa",
        "desc": "Keskustele agentin kanssa yhdessä muiden palvelimen käyttäjien kanssa. Agentti toimii omistajan työtilassa, mutta vastaukset käyttävät palvelimen mallia ja kiintiötä.",
        "where": "Keskustelun ihmisrivillä Kutsu, ja kutsutulla Jaettu kanssasi -osiossa.",
        "shows": "Osallistujan viestit tulevat keskusteluun hänen nimellään. Hänen viesteihinsä agentti vastaa ilman työkaluja, kunnes päästät sen jatkamaan tai annat hänelle Täydet oikeudet.",
        "needs": "Kutsuttavan pitää olla kirjautunut tälle palvelimelle.",
        "caption": "Muut mukana"
      },
      "rail-state-motion": {
        "name": "Keskustelurivin siirtyminen",
        "desc": "Keskustelun rivi liukuu uuteen osioonsa, kun sen tila muuttuu.",
        "where": "Sivupalkin keskusteluissa ja puhelimen valikkopainikkeessa.",
        "shows": "Näet, mihin keskustelu siirtyi. Monta muutosta liikkuu yhdessä. Piilossa olevan rivin muutoksen näyttää reunan merkki.",
        "needs": "Jos laitteesi vähentää liikettä, muutoksesta kertoo hetkeksi jäävä reunus liikkeen sijaan.",
        "caption": "Rivi siirtyy"
      },
      "workspace-header-c2a": {
        "name": "Työtilan yläosa: laatat ja painikkeet",
        "desc": "Työtilan kuvake, nimi ja ääni muodostavat yhden yläosan. Toiminnot ovat pieninä painikkeina laattojen vieressä.",
        "where": "Työtilan etusivun yläosassa. Puhelimessa painikkeet ovat laattojen alla.",
        "shows": "Uusi keskustelu näkyy sanoin. Uusi worktree säilyttää sanansa työpöydällä; puhelimessa sen kuvakkeen selittää ?-tila. Painikkeiden vihjeet kertovat teon.",
        "needs": "Ei muita kokeiluja. Pois kytkeminen palauttaa nykyisen yläosan muuttamatta työtilan asetuksia.",
        "caption": "Laatat ja toiminnot"
      },
      "agent-agent-messages": {
        "name": "Agenttien viestit keskustelujen välillä",
        "desc": "Kun pyydät agenttia kertomaan jotain toiselle keskustelullesi, viesti näkyy molemmissa keskusteluissa omana lohkonaan eikä koskaan sinun viestinäsi.",
        "where": "Lähettävässä keskustelussa viesti on lähetysnuolen ja vastaanottajan nimen kanssa siinä, mistä se lähti. Vastaanottavassa se on agentin kuvakkeen ja lähettäjän nimen kanssa siinä, mihin se tuli.",
        "shows": "Keskustelun nimen linkkinä samaan viestiin toisessa keskustelussa, ajan ja viestin. Kun agentti lainasi aiempaa viestiä, lainaus on yhtenä rivinä viestin yllä. Jonossa odottava viesti nimeää lähettäjänsä.",
        "needs": "Viestit kulkevat vain omien keskustelujesi välillä. Toisen agentin viesti näkyy aina lähettäjänsä nimellä eikä koskaan sinun viestinäsi, ja vastaanottava agentti tietää, ettei se tullut sinulta, myös ominaisuuden ollessa pois päältä; silloin nimi ei ole linkki, lainausta ei näy ja lähetetty viesti on komentorivi.",
        "caption": "Viesti keskustelusta Kvartaaliraportti"
      },
      "scheduled-runs": {
        "name": "Ajastetut ajot",
        "desc": "Pyydä agenttia tekemään jotain toistuvasti, esimerkiksi tarkistamaan joka maanantaiaamu, vastaavatko README ja kuvat sovellusta. Agentti luo ajastuksen, ja joka ajo on uusi keskustelu, joka voi verrata edelliseen.",
        "where": "Sivupalkin yläosan Ajastukset-paikassa ja keskustelussa, jossa agentti loi tai muutti ajastuksen: Open Habitatin rivi agentin vastauksen alla.",
        "shows": "Jokaisen ajastuksen toistuvuuden, seuraavan ajon, ohjeen Ajastimen viestinä ja ajot keskusteluineen. Voit ajaa heti, keskeyttää, jatkaa ja poistaa; muut muutokset pyydät agentilta. Uusi ajastus ja epäonnistunut ajo näkyvät paikan luvussa.",
        "needs": "Ajot käyttävät omaa mallikiintiötäsi. Enintään 20 käytössä olevaa ajastusta, tiheimmillään kerran päivässä. Ylläpitäjä voi poistaa ajastetut ajot käytöstä koko palvelimelta.",
        "caption": "Ajastus"
      },
      "iprally-connect": {
        "name": "IPRally",
        "desc": "Yhdistä IPRally-patenttihaku agenttien käyttöön omalla IPRally-tililläsi. Agentti hakee samankaltaisia patentteja kuvauksesta tai julkaisunumerosta, tekee Boolean-hakuja ja lukee patenttien vaatimukset ja perheet sekä tallentamasi IPRally-työt.",
        "where": "Asetukset › Integraatiot.",
        "shows": "IPRally-yhteyden tilan ja sen, mihin asti kirjautuminen on voimassa ja uusiutuuko se itsestään.",
        "needs": "IPRallyn Professional- tai Lite-lisenssi ja yrityksesi myöntämä MCP-käyttöoikeus. Tulokset ovat tutkimusaineistoa, eivät oikeudellinen arvio.",
        "caption": "IPRally"
      }
    },
    "picture": {
      "waiting": "3 odottaa sinua",
      "waitingWhy": "Kuvien pakkaus, …",
      "goThrough": "Avaa seuraava",
      "composer": "Kirjoita agentille…",
      "iconRows": "Ikoniprototyypin suunnat",
      "railIcons": "Rail-ikonit",
      "pilot": "pilot.16 testipalvelimelle",
      "now": "nyt",
      "browser": "Selain",
      "browserWaits": "Netvisor odottaa sinua"
    },
    "reload": "Lue tallennettu valinta",
    "intro": "Keskeneräisiä ominaisuuksia, joita voit kokeilla jo nyt. Ne voivat vielä muuttua tai poistua. Valinnat tallentuvat tilillesi ja koskevat kaikkia laitteitasi.",
    "readError": "Valintoja ei voitu lukea. Lue tallennettu valinta uudelleen.",
    "off": "Pois",
    "on": "Päällä",
    "writeError": "Valintaa ei voitu tallentaa. Lue tallennettu valinta ennen uutta yritystä.",
    "where": "Missä",
    "shows": "Mitä näkyy",
    "needs": "Edellyttää",
    "coming": "Tulossa. Tämä versio ei vielä näytä ominaisuutta; valintasi tulee voimaan, kun se on valmis."
  },
  "en": {
    "features": {
      "rewind-conversation": {
        "name": "Go back here",
        "desc": "Go back to an earlier message of yours in the same conversation. You can also restore the files the agent changed after it, or the files alone.",
        "where": "In your own message's ⋯ menu. The confirmation opens above the message field, and your message goes back into the field to edit.",
        "shows": "What is set aside and which files are restored. The replaced continuation stays in the conversation as a row you can open or continue from, with its files.",
        "needs": "Files are restored for messages you sent while the feature was on. All later changes to files the agent edited are replaced, including your own. The current contents are saved first so you can undo the restore. Files changed only by commands stay as they are. Copies of the files stay in your own account.",
        "caption": "Your message's menu"
      },
      "multiplayer": {
        "name": "Other people in a conversation",
        "desc": "Talk with the agent together with other users of this server. The agent works in the owner's workspace, but its replies use the server's model and quota.",
        "where": "Invite on the conversation's people row, and Shared with you for the invited person.",
        "shows": "A participant's messages appear under their name. The agent answers them without tools until you let it continue or give them full rights.",
        "needs": "The invited person must have signed in to this server.",
        "caption": "Others in"
      },
      "rail-state-motion": {
        "name": "Conversation row movement",
        "desc": "A conversation's row slides into its new section when its state changes.",
        "where": "In the sidebar conversations and the phone's menu button.",
        "shows": "You see where the conversation went. Several changes move together. An edge marker shows changes to rows out of sight.",
        "needs": "If your device reduces motion, a temporary outline shows the change instead of movement.",
        "caption": "The row moves"
      },
      "workspace-header-c2a": {
        "name": "Workspace header: tiles and buttons",
        "desc": "The workspace icon, name and sound form one header. Small action buttons sit beside the tiles.",
        "where": "At the top of the workspace page. On a phone the buttons sit below the tiles.",
        "shows": "New conversation has a visible label. New worktree keeps its label on desktop; on a phone, ? mode explains its icon. Button tooltips name each action.",
        "needs": "No other experiments. Switching it off restores the current header without changing workspace settings.",
        "caption": "Tiles and actions"
      },
      "agent-agent-messages": {
        "name": "Agent messages between conversations",
        "desc": "When you ask an agent to tell another of your conversations something, the message shows in both conversations as its own block, never as your message.",
        "where": "In the sending conversation the message has the send arrow and the recipient's name where it was sent. In the receiving one it has the agent icon and the sender's name where it arrived.",
        "shows": "The conversation's name as a link to the same message in the other conversation, the time and the message. When the agent quoted an earlier message, the quote is one line above it. A message waiting in the queue names its sender.",
        "needs": "Messages travel only between your own conversations. Another agent's message always shows its sender's name and never as your message, and the receiving agent knows it did not come from you, even with this feature off; then the name is not a link, no quote shows and a sent message is a command row.",
        "caption": "Message from Quarterly report"
      },
      "scheduled-runs": {
        "name": "Scheduled runs",
        "desc": "Ask the agent to do something on a recurring schedule, for example to check every Monday morning whether the README and screenshots still match the app. The agent creates the schedule, and every run is a new conversation that can compare with the previous one.",
        "where": "In the Schedules place at the top of the sidebar, and in the conversation where the agent created or changed a schedule: Open Habitat's line under the agent's reply.",
        "shows": "Each schedule's cadence, next run, prompt as the Scheduler's message and its runs with their conversations. You can run now, pause, resume and delete; for other changes you ask the agent. A new schedule and a failed run show in the place's count.",
        "needs": "Runs use your own model quota. At most 20 active schedules, at most once a day. The administrator can turn scheduled runs off for the whole server.",
        "caption": "Schedule"
      },
      "iprally-connect": {
        "name": "IPRally",
        "desc": "Connect IPRally patent search for your agents with your own IPRally account. The agent finds similar patents from a description or a publication number, runs Boolean searches, and reads patents' claims and families as well as your saved IPRally work.",
        "where": "Settings › Integrations.",
        "shows": "The IPRally connection's state, until when its sign-in lasts and whether it renews by itself.",
        "needs": "An IPRally Professional or Lite licence and MCP access granted by your company. Results are research material, not a legal opinion.",
        "caption": "IPRally"
      }
    },
    "picture": {
      "waiting": "3 waiting for you",
      "waitingWhy": "Image compression, …",
      "goThrough": "Open next",
      "composer": "Write to the agent…",
      "iconRows": "Directions for the icon prototype",
      "railIcons": "Rail icons",
      "pilot": "pilot.16 to the test server",
      "now": "now",
      "browser": "Browser",
      "browserWaits": "Netvisor is waiting for you"
    },
    "reload": "Read the saved choice",
    "intro": "Unfinished features you can already try. They may still change or go away. The choices are saved to your account and apply to all your devices.",
    "readError": "The choices could not be read. Read the saved choice again.",
    "off": "Off",
    "on": "On",
    "writeError": "The choice could not be saved. Read the saved choice before trying again.",
    "where": "Where",
    "shows": "What shows",
    "needs": "Needs",
    "coming": "Coming. This version does not show the feature yet; your choice takes effect when it is ready."
  }
}
```
