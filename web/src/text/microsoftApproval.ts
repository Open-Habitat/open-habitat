import { catalog } from "../i18n";

// A Microsoft call that the person's secrets companion holds until they
// decide (app/microsoftApproval.ts). The companion has only the call itself,
// so the question names the action by its tool and shows the exact
// parameters; it reads nothing from the account to describe it.
const fi = {
  provider: "Microsoft",
  action: (tool: string) => `Microsoft-kutsu ${tool}`,
  consequence:
    "Kutsu tehdään heti kun sallit, täsmälleen alla näkyvin tiedoin. Tarkista vastaanottajat ja sisältö teknisestä kutsusta.",
  expired:
    "Lupa ehti vanhentua, eikä kutsua tehty. Agentti voi pyytää uudelleen.",
  refused: "Kutsu ei enää odottanut lupaa, eikä sitä tehty.",
  uncertain:
    "Vastaus ei varmasti mennyt perille. Jos kysymys palaa, vastaa uudelleen.",
};

export const microsoftApprovalText = catalog(fi, {
  provider: "Microsoft",
  action: (tool) => `Microsoft call ${tool}`,
  consequence:
    "The call is made as soon as you allow it, exactly as shown below. Check the recipients and content in the technical call.",
  expired:
    "The permission expired and the call was not made. The agent can ask again.",
  refused: "The call was no longer waiting for permission and was not made.",
  uncertain:
    "Your answer may not have arrived. If the question returns, answer again.",
});
