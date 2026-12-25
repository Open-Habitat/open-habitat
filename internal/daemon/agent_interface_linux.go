//go:build linux

package daemon

// interfaceName is what the web interface calls the rail's three sections in
// one stored interface language. The values follow web/src/text/navigation.ts,
// web/src/text/quietRail.ts and their locales; TestInterfaceNamesFollowWeb
// fails when they drift.
type interfaceName struct {
	language              string
	yours, running, quiet string
}

var interfaceNames = map[string]interfaceName{
	"fi":    {"Finnish (`fi`)", "Sinun vuorosi", "Käynnissä", "Hiljaiset"},
	"en":    {"English (`en`)", "Your turn", "Running", "Quiet"},
	"en-US": {"English (US) (`en-US`)", "Your turn", "Running", "Quiet"},
	"en-GB": {"English (UK) (`en-GB`)", "Your turn", "Running", "Quiet"},
	"zh-CN": {"Simplified Chinese (`zh-CN`)", "轮到你", "正在运行", "闲置"},
	"zh-TW": {"Traditional Chinese (`zh-TW`)", "輪到你", "執行中", "閒置"},
	"ja":    {"Japanese (`ja`)", "あなたの番", "実行中", "休止中"},
}

// interfaceContext is the launch part after the guide. It is read at each
// launch, so a language changed during a conversation takes effect at the
// next launch of Pi. Without a stored language the names are the English ones
// and the language is reported unknown.
func interfaceContext(home string) string {
	language := ""
	if prefs, err := readPreferences(home); err == nil {
		language = prefs.Language
	}
	return interfaceContextFor(language)
}

func interfaceContextFor(language string) string {
	names, known := interfaceNames[language]
	if !known {
		names = interfaceNames["en-US"]
		return "\n## The person's interface\n\nThe person's interface language is not known; the rail's sections are, in English, `yours` = *" + names.yours + "*, `running` = *" + names.running + "*, and `quiet` = *" + names.quiet + "*.\n"
	}
	return "\n## The person's interface\n\nThe person's interface language is " + names.language + ". The rail's sections are `yours` = *" + names.yours + "*, `running` = *" + names.running + "*, and `quiet` = *" + names.quiet + "*. Use these names when telling the person where something is.\n"
}
