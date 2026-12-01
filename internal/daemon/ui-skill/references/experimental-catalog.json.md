# Experimental feature catalog

Generated from internal/experimental/catalog.json; do not edit.

```json
{
  "features": [
    { "id": "rewind-conversation", "landed": true },
    { "id": "remote-browser", "landed": true },
    { "id": "multiplayer", "landed": true },
    { "id": "own-machines-ssh-config", "landed": true },
    { "id": "sounds-active-device", "landed": true },
    { "id": "rail-state-motion", "landed": true },
    { "id": "workspace-header-c2a", "landed": true },
    { "id": "reply-to-message", "landed": true },
    { "id": "conversation-times", "landed": true },
    { "id": "agent-agent-messages", "landed": true },
    { "id": "wake-as-chip", "landed": true },
    { "id": "model-picker-one-list", "landed": true },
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
      "remote-browser": {
        "name": "Oma palvelinselain",
        "desc": "Oma Chrome-selain palvelimella. Kirjaudut sillä palveluun, ja agentti käyttää samaa kirjautunutta selainta. Näet livenä, mitä agentti tekee, ja otat ohjauksen, kun ikkuna tarvitsee sinua.",
        "where": "Keskustelun kirjoituskentän yllä Selain-sirussa, josta aukeaa palkki ikkunoiden kuvineen, ja sivupalkin ylimpänä rivinä.",
        "shows": "Ikkunat pieninä kuvina, agentin osoittimen ja klikkaukset. Ikkuna, joka tarvitsee sinua, nousee isoksi pyyntönsä viereen. Katselu ei vie ohjausta agentilta.",
        "needs": "Palvelimen, jolle selain on asennettu. Agentti toimii selaimessa sinun tunnuksillasi: se saa käyttää kaikkea, mihin selain on kirjautunut. Selain sulkeutuu vuorokauden käyttämättömyyden jälkeen, ja kirjautumiset säilyvät.",
        "caption": "Selain kentän yllä"
      },
      "multiplayer": {
        "name": "Muut ihmiset keskustelussa",
        "desc": "Kutsu toinen tämän palvelimen käyttäjä mukaan keskusteluusi agentin kanssa. Agentti on sinun: sinun mallisi, kiintiösi ja yhteytesi.",
        "where": "Keskustelun ihmisrivillä Kutsu, ja kutsutulla Jaettu kanssasi -osiossa.",
        "shows": "Osallistujan viestit tulevat keskusteluun hänen nimellään. Hänen viesteihinsä agentti vastaa ilman työkaluja, kunnes päästät sen jatkamaan tai annat hänelle Täydet oikeudet.",
        "needs": "Kutsuttavan pitää olla kirjautunut tälle palvelimelle.",
        "caption": "Muut mukana"
      },
      "own-machines-ssh-config": {
        "name": "Koneet ~/.ssh/config:sta",
        "desc": "Omat koneet näyttää myös yhteydet, jotka olet itse kirjoittanut ~/.ssh/config-tiedostoosi. Voit näyttää ne omina koneinasi tai piilottaa ne.",
        "where": "Asetusten Omat koneet -sivulla koneiden alla ryhmässä Löytyi ~/.ssh/config:sta. Näytetty yhteys siirtyy koneiden listaan korttina.",
        "shows": "Jokaisesta yhteydestä osoitteen, käyttäjän, portin, avaintiedostot ja onko ne olemassa, ProxyJumpin sekä tiedoston ja rivin. Yhteys tarkistetaan vain, kun painat Tarkista yhteys.",
        "needs": "Habitat lukee tiedoston omana käyttäjänäsi eikä koskaan kirjoita siihen tai known_hostsiin. Jokeririvejä, Match-lohkoja ja Git-palveluita ei näytetä.",
        "caption": "Löytyi ~/.ssh/config:sta"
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
      "sounds-active-device": {
        "name": "Ääni vain käyttämälläsi laitteella",
        "desc": "Kun Habitat on auki usealla laitteella, merkkiääni soi vain siinä, jota käytät: sillä, jolla kirjoitit, klikkasit tai kosketit viimeksi.",
        "where": "Merkkiäänessä, kun keskustelu tulee sinun vuorollesi. Asetukset eivät muutu.",
        "shows": "Muut avoimet välilehdet ja laitteet ovat hiljaa. Jos mitään laitetta ei ole käytetty viiteen minuuttiin, ääni soi kaikilla kuten ennen.",
        "needs": "Jokainen avoin välilehti kertoo omalle palvelimellesi, onko se näkyvissä ja milloin sitä viimeksi käytettiin. Tieto on vain muistissa, eikä sitä näe kukaan muu. Välilehti, joka ei saa palvelimeen yhteyttä, soittaa äänen.",
        "caption": "Vain tällä laitteella"
      },
      "reply-to-message": {
        "name": "Vastaa agentin viestiin",
        "desc": "Vastaa johonkin agentin aiempaan viestiin tai sen tarjoamaan näkymään tai tiedostoon. Agentti saa viestisi mukana lainauksen, josta se tietää, mihin vastaat.",
        "where": "Agentin viestin oikeassa yläkulmassa Kopioi-painikkeen vieressä ja näkymä- ja tiedostokortin oikeassa yläkulmassa. Tiedostopaketin tiedostolistassa jokaisella tiedostolla on oma painikkeensa. Lainaus tulee kirjoituskentän ylimmäksi riviksi, ja ✕ poistaa sen.",
        "shows": "Lähetetyn viestisi yllä näkyy lainaus: viestin alku tai kortin otsikko. Lainauksen napautus vie alkuperäiseen viestiin tai korttiin ja korostaa sen hetkeksi.",
        "needs": "Agentti saa viestin ensimmäisen virkkeen, enintään 160 merkkiä, tai näkymän tai tiedoston tunnisteen ja lähteen. Viestin tai kortin pitää olla yhä tässä keskustelussa; Palaa tähän -toiminnolla sivuun jäänyttä viestiä ei voi lainata, eikä poistettuun tiedostoon voi vastata.",
        "caption": "Vastaat agentin viestiin"
      },
      "conversation-times": {
        "name": "Ajat keskustelussa",
        "desc": "Keskustelu näyttää, milloin mikin viesti kirjoitettiin. Päivän vaihtuessa on erotin, ja pitkä monivaiheinen vuoro kertoo, kauanko se kesti.",
        "where": "Jokaisen viestin otsakkeessa heti nimen perässä (”Sinä 16.40”, ”Vastaus valmis 17.03”) ja keskustelussa päivän vaihtuessa (Tänään, Eilen, päivämäärä).",
        "shows": "Viestin tallennusajan laitteesi aikavyöhykkeessä. Yli viiden minuutin vuoro, jossa on useampi vaihe, saa viimeiseen vastaukseensa keston (”vuoro kesti 48 min”); keskeytetty vuoro saa sen keskeytysriville. Yksivaiheisen vuoron kesto on jo työrivillä.",
        "needs": "Ajat tulevat agentin omasta historiasta. Viesti, jolle historia ei ole tallentanut aikaa, näkyy ilman aikaa.",
        "caption": "Sinä 16.40"
      },
      "wake-as-chip": {
        "name": "Herätykset siruna",
        "desc": "Odottavat herätykset vievät vain yhden sirun kirjoituskentän yllä. Avaa siru, kun haluat katsoa tai muuttaa niitä.",
        "where": "Keskustelun kirjoituskentän yllä, tiedostojen ja taustatyön vieressä.",
        "shows": "Seuraavan herätyksen ajan ja +N-merkillä, kuinka monta muuta odottaa. Avattu lista näyttää jokaisen ajan, agentin muistiinpanon ja omat toiminnot.",
        "needs": "Agentin asettaman herätyksen. Pois kytkeminen palauttaa herätyspalkin; asetetut herätykset eivät muutu.",
        "caption": "22.22 +4"
      },
      "agent-agent-messages": {
        "name": "Agenttien viestit keskustelujen välillä",
        "desc": "Kun pyydät agenttia kertomaan jotain toiselle keskustelullesi, viesti näkyy molemmissa keskusteluissa omana lohkonaan eikä koskaan sinun viestinäsi.",
        "where": "Lähettävässä keskustelussa viesti on lähetysnuolen ja vastaanottajan nimen kanssa siinä, mistä se lähti. Vastaanottavassa se on agentin kuvakkeen ja lähettäjän nimen kanssa siinä, mihin se tuli.",
        "shows": "Keskustelun nimen linkkinä samaan viestiin toisessa keskustelussa, ajan ja viestin. Kun agentti lainasi aiempaa viestiä, lainaus on yhtenä rivinä viestin yllä. Jonossa odottava viesti nimeää lähettäjänsä.",
        "needs": "Viestit kulkevat vain omien keskustelujesi välillä. Toisen agentin viesti näkyy aina lähettäjänsä nimellä eikä koskaan sinun viestinäsi, ja vastaanottava agentti tietää, ettei se tullut sinulta, myös ominaisuuden ollessa pois päältä; silloin nimi ei ole linkki, lainausta ei näy ja lähetetty viesti on komentorivi.",
        "caption": "Viesti keskustelusta Kvartaaliraportti"
      },
      "model-picker-one-list": {
        "name": "Yksi mallilista",
        "desc": "Uuden keskustelun mallivalitsin näyttää kaikkien kytkettyjen tilaustesi ja avaintesi mallit yhdessä listassa. Palveluntarjoajaa ei valita erikseen.",
        "where": "Uuden keskustelun kirjoituskentän mallipainikkeessa. Asetusten oletusmallin valinta pysyy ennallaan.",
        "shows": "Ryhmät Tilaukset ja API-avaimet samassa järjestyksessä kuin Tekoäly-asetuksissa, ja kunkin tilauksen tai avaimen nimen alla sen mallit. Lista avautuu valitun mallin kohdalta. Jos mitään ei ole kytketty, valitsin näyttää painikkeet, jotka vievät kytkemään tilauksen tai avaimen.",
        "needs": "Näkyvät vain tilaukset ja avaimet, jotka on kytketty Tekoäly-asetuksissa. Claude-tilaus näkyy, kun sen kirjautuminen on vahvistettu.",
        "caption": "Kaikki mallit yhdessä"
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
    "coming": "Tulossa. Tämä versio ei vielä näytä ominaisuutta; valintasi tulee voimaan, kun se on valmis.",
    "unavailable": "Tällä palvelimella ei ole selainympäristöä (TigerVNC ja Google Chrome), joten selain ei käynnisty. Asia kuuluu ylläpitäjälle: Open Habitatin päivitys asentaa ympäristön."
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
      "remote-browser": {
        "name": "Your own server browser",
        "desc": "Your own Chrome on the server. You sign in to a service with it, and the agent uses the same signed-in browser. You see live what the agent does and take control when a window needs you.",
        "where": "Above the conversation's message field in the Browser chip, which opens a strip with pictures of the windows, and as the top row of the sidebar.",
        "shows": "The windows as small pictures, the agent's pointer and clicks. A window that needs you grows large beside its request. Watching never takes control from the agent.",
        "needs": "A server with the browser installed. The agent may use everything the browser is signed in to, in your name. The browser closes after a day unused, and sign-ins are kept.",
        "caption": "Browser above the field"
      },
      "multiplayer": {
        "name": "Other people in a conversation",
        "desc": "Invite another person on this server into your conversation with the agent. The agent stays yours: your model, quota and connections.",
        "where": "Invite on the conversation's people row, and Shared with you for the invited person.",
        "shows": "A participant's messages appear under their name. The agent answers them without tools until you let it continue or give them full rights.",
        "needs": "The invited person must have signed in to this server.",
        "caption": "Others in"
      },
      "own-machines-ssh-config": {
        "name": "Machines from ~/.ssh/config",
        "desc": "Your own machines also shows the connections you wrote yourself in your ~/.ssh/config. You can show them as your own machines or hide them.",
        "where": "On the Your own machines page in Settings, below the machines, in the group Found in ~/.ssh/config. A shown connection moves into the machine list as a card.",
        "shows": "For each connection the address, user, port, key files and whether they exist, the ProxyJump, and the file and line. A connection is checked only when you press Check connection.",
        "needs": "Habitat reads the file as your own user and never writes to it or to known_hosts. Wildcard lines, Match blocks and Git services are not shown.",
        "caption": "Found in ~/.ssh/config"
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
      "sounds-active-device": {
        "name": "Sound only on the device you use",
        "desc": "When Habitat is open on several devices, the attention sound plays only on the one you are using: where you last typed, clicked or touched.",
        "where": "In the attention sound, when a conversation becomes your turn. The settings stay as they are.",
        "shows": "Your other open tabs and devices stay quiet. If no device has been used for five minutes, the sound plays on all of them as before.",
        "needs": "Each open tab tells your own server whether it is visible and when it was last used. This is kept in memory only, and nobody else sees it. A tab that cannot reach the server plays the sound.",
        "caption": "Only on this device"
      },
      "reply-to-message": {
        "name": "Reply to an agent message",
        "desc": "Reply to one of the agent's earlier messages, or to a view or file it offered. The agent gets a quote with your message, so it knows what you are answering.",
        "where": "In the top-right corner of the agent's message, next to Copy, and in the top-right corner of a view or file card. In a file package's list each file has its own button. The quote becomes the first row of the message field, and ✕ removes it.",
        "shows": "The quote shows above your sent message: the start of the message or the card's title. Tapping the quote takes you to the original message or card and highlights it for a moment.",
        "needs": "The agent gets the message's first sentence, at most 160 characters, or the view's or file's id and source. The message or card must still be in this conversation; a message set aside with Go back here cannot be quoted, and a removed file cannot be answered.",
        "caption": "Replying to the agent's message"
      },
      "conversation-times": {
        "name": "Times in a conversation",
        "desc": "The conversation shows when each message was written. A separator marks a new day, and a long multi-stage turn says how long it took.",
        "where": "In every message's header right after the name (“You 16:40”, “Reply done 17:03”) and in the conversation where the day changes (Today, Yesterday, the date).",
        "shows": "When the message was saved, in your device's time zone. A turn longer than five minutes with more than one stage gets its duration on its last reply (“the turn took 48 min”); a stopped turn on its stopped row. A single-stage turn's duration is already on its work row.",
        "needs": "The times come from the agent's own history. A message the history saved no time for shows none.",
        "caption": "You 16:40"
      },
      "wake-as-chip": {
        "name": "Wakes as a chip",
        "desc": "Pending wakes take just one chip above the message field. Open it to inspect or change them.",
        "where": "Above the conversation’s message field, beside files and background work.",
        "shows": "The next wake’s time and +N for how many others are pending. The list shows each time, the agent’s note and individual controls.",
        "needs": "A wake set by the agent. Turning this off restores the wake bar without changing any scheduled wakes.",
        "caption": "22:22 +4"
      },
      "agent-agent-messages": {
        "name": "Agent messages between conversations",
        "desc": "When you ask an agent to tell another of your conversations something, the message shows in both conversations as its own block, never as your message.",
        "where": "In the sending conversation the message has the send arrow and the recipient's name where it was sent. In the receiving one it has the agent icon and the sender's name where it arrived.",
        "shows": "The conversation's name as a link to the same message in the other conversation, the time and the message. When the agent quoted an earlier message, the quote is one line above it. A message waiting in the queue names its sender.",
        "needs": "Messages travel only between your own conversations. Another agent's message always shows its sender's name and never as your message, and the receiving agent knows it did not come from you, even with this feature off; then the name is not a link, no quote shows and a sent message is a command row.",
        "caption": "Message from Quarterly report"
      },
      "model-picker-one-list": {
        "name": "One model list",
        "desc": "The new conversation's model picker shows the models of all your connected subscriptions and keys in one list. You do not choose the provider separately.",
        "where": "In the model button of a new conversation's message field. Choosing the default model in Settings stays as it is.",
        "shows": "The groups Subscriptions and API keys in the same order as in the AI settings, and each subscription's or key's models under its name. The list opens where the chosen model is. When nothing is connected, the picker shows buttons that take you to connect a subscription or key.",
        "needs": "Only the subscriptions and keys connected in the AI settings show. The Claude subscription shows once its sign-in is confirmed.",
        "caption": "All models together"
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
    "coming": "Coming. This version does not show the feature yet; your choice takes effect when it is ready.",
    "unavailable": "This server has no browser environment (TigerVNC and Google Chrome), so the browser cannot start. This is for the administrator: upgrading Open Habitat installs it."
  }
}
```
