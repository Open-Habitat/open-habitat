//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"os/user"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/transport"
)

// heldFakePi records every launch (and the rest it was started from, and
// whether it got Pi's project-trust --approve) and
// prompt in the synthetic home so a test can count native writes. Files in HOME steer it: start-delay (seconds before
// answering get_state), start-fail (exit before reading any request),
// prompt-exit (exit on a prompt without answering it), prompt-hold (keep
// the turn running until the file is removed), background (answer the
// process bridge with one running background process; background-state
// finished answers with none), wake-decline (refuse Habitat's own wake) and
// stop-delay (seconds the bridge takes to record a restart's stop).
// It reads no request while a turn runs, so a steer or follow-up written then
// reaches it settled. As in Pi, it stays in the queue until a clear returns it
// or a later prompt's run takes it.
const heldFakePi = `#!/usr/bin/env python3
import datetime,json,os,sys,time,uuid,subprocess
home=os.environ["HOME"]; args=sys.argv[1:]
sid=None; existing=None
for i,a in enumerate(args[:-1]):
    if a=="--session-id": sid=args[i+1]
    if a=="--session": existing=args[i+1]; sid=os.path.basename(existing)[:-6].split("_")[-1]
current_provider=args[args.index("--provider")+1] if "--provider" in args else "openai-codex"
current_model=args[args.index("--model")+1] if "--model" in args else "fake"
current_thinking=args[args.index("--thinking")+1] if "--thinking" in args else "off"
COMMANDS=[dict(name="skill:git-commit",description="Commit the work",source="skill",sourceInfo=dict(path=home+"/.pi/agent/skills/git-commit/SKILL.md",source="auto",scope="user")),dict(name="fix-tests",description="Fix failing tests",source="prompt",sourceInfo=dict(path=os.getcwd()+"/.pi/prompts/fix-tests.md",source="auto",scope="project")),dict(name="mcp",description="Manage MCP servers",source="extension",sourceInfo=dict(path="builtin:mcp",source="builtin",scope="user")),dict(name="oh-conversation-recap",description="recap",source="extension",sourceInfo=dict(path="/x",source="cli",scope="temporary")),dict(name="../bad name",description="x",source="skill",sourceInfo=dict())]
open(os.path.join(home,"trust.log"),"a").write(("approve " if "--approve" in args else "default ")+os.getcwd()+"\n")
if "--no-session" in args:
    open(os.path.join(home,"launches.log"),"a").write("helper "+os.getcwd()+"\n")
    for line in sys.stdin:
        r=json.loads(line)
        if r["type"]=="get_commands": print(json.dumps(dict(type="response",id=r["id"],command="get_commands",success=True,data=dict(commands=COMMANDS))),flush=True)
    sys.exit(0)
open(os.path.join(home,"launches.log"),"a").write(sid+"\n")
open(os.path.join(home,"launch-rest.log"),"a").write(os.environ.get("OPEN_HABITAT_STOP_CAUSE","-")+" "+os.environ.get("OPEN_HABITAT_STOPPED_AT","-")+"\n")
if os.path.exists(os.path.join(home,"start-fail")): sys.exit(3)
cwd=os.getcwd()
d=os.path.join(home,".pi","agent","sessions","--"+cwd.strip("/").replace("/","-")+"--")
path=existing or os.path.join(d,time.strftime("%Y-%m-%dT%H-%M-%S-000Z",time.gmtime())+"_"+sid+".jsonl")
parent=None
if existing:
    for line in open(existing):
        try: e=json.loads(line)
        except Exception: continue
        if e.get("type")!="session" and e.get("id"): parent=e["id"]
def now(): return datetime.datetime.now(datetime.timezone.utc).isoformat().replace("+00:00","Z")
def append(entry):
    global parent
    if not os.path.exists(path):
        os.makedirs(d,exist_ok=True)
        with open(path,"w") as f: f.write(json.dumps(dict(type="session",version=3,id=sid,timestamp=now(),cwd=cwd))+"\n")
    eid=uuid.uuid4().hex[:8]
    entry.update(id=eid,parentId=parent,timestamp=now()); parent=eid
    with open(path,"a") as f: f.write(json.dumps(entry)+"\n")
import threading
LOCK=threading.Lock()
def out(v):
    with LOCK: print(json.dumps(v),flush=True)
QUEUE=dict(steering=[],followUp=[])
def queue_update(): out(dict(type="queue_update",**QUEUE))
if os.path.exists(os.path.join(home,"background")):
    import socket,threading
    proc_state={"child":None,"stopped":False,"stopped_waits":set()}
    def direct_wait(command):
        cmd=str(command).strip()
        return cmd.startswith("taskfleet run wait ") and not any(x in cmd for x in ("&&","||",";","|","&","$",">","<"))
    def flag_value(name, fallback):
        path=os.path.join(home,name)
        if not os.path.exists(path): return fallback
        return open(path).read().strip() not in ("","0","false","no")
    def auto_wait_for(command):
        return flag_value("background-auto-wait", direct_wait(command))
    def background_records():
        forpath=os.path.join(home,"background-for")
        if os.path.exists(forpath) and open(forpath).read().strip()!=sid: return []
        statepath=os.path.join(home,"background-state")
        state=open(statepath).read() if os.path.exists(statepath) else "running"
        if state=="unknown": return None
        if state=="finished" or proc_state["stopped"]: return []
        command="make"
        if os.path.exists(os.path.join(home,"background-wait-command")):
            command=open(os.path.join(home,"background-wait-command")).read().strip()
        elif os.path.exists(os.path.join(home,"background-wait")):
            command="taskfleet run wait 01m53wnktnxb4w2xgdd79a66de --output json"
        records=[dict(id="proc_1a2b",name="kääntäjä",command=command,cwd=cwd,status="running",startTime=1,auto_wait=auto_wait_for(command))]
        if os.path.exists(os.path.join(home,"background-wait-run-ids")):
            ids=open(os.path.join(home,"background-wait-run-ids")).read().split()
            for p in records:
                p["run_ids"]=ids; p["run_ids_known"]=len(ids)>0
        if os.path.exists(os.path.join(home,"background-extra")):
            records.append(dict(id="proc_2b3c",name="testit",command="npm test",cwd=cwd,status="running",startTime=2))
        return [p for p in records if p["id"] not in proc_state["stopped_waits"]]
    if os.path.exists(os.path.join(home,"background-real")):
        proc_state["child"]=subprocess.Popen(["/bin/sleep","300"])
        open(os.path.join(home,"background-child.pid"),"w").write(str(proc_state["child"].pid))
    def brief(p):
        return dict(id=p["id"],name=p["name"],command=p["command"],cwd=p.get("cwd",""),startTime=p["startTime"],status=p["status"],auto_wait=p.get("auto_wait",False))
    # Pi awaits the companion's session_start, which listens before it
    # returns, so the socket accepts before Pi reads its first command.
    srv=socket.socket(socket.AF_UNIX); srv.bind(os.environ["OH_PROCESS_SOCKET"]); srv.listen(4)
    def bridge():
        while True:
            conn,_=srv.accept(); q=json.loads(conn.makefile().readline() or "{}")
            if q.get("op")=="list" and os.path.exists(os.path.join(home,"background-wake-now")):
                os.remove(os.path.join(home,"background-wake-now"))
                waits=[p for p in (background_records() or []) if str(p["command"]).startswith("taskfleet run wait")]
                if waits:
                    for p in waits: proc_state["stopped_waits"].add(p["id"])
                    out(dict(type="agent_start"))
                    append(dict(type="custom_message",customType="ad-process:notification",display=True,content="wait ended",details=dict(kind="success",processId=waits[0]["id"],processName=waits[0]["name"],command=waits[0]["command"],summary="wait ended")))
                    ms=int(time.time()*1000)
                    append(dict(type="message",message=dict(role="assistant",content=[dict(type="text",text="herätty odotuksesta")],timestamp=ms,stopReason="stop")))
                    out(dict(type="message_end",message=dict(role="assistant",stopReason="stop")))
                    out(dict(type="agent_end")); out(dict(type="agent_settled"))
            if q.get("op")=="schedule_change":
                if not os.path.exists(os.path.join(home,"schedule-history-fail")):
                    append(dict(type="custom",customType="oh-schedule-change",data=q["change"]))
                conn.sendall((json.dumps(dict(ok=True,data=dict(written=True)))+"\n").encode()); conn.close()
                continue
            if q.get("op")=="wake":
                # Habitat's own wake: logged, declined with wake-decline,
                # otherwise the catch-up becomes a turn as the companion's does.
                open(os.path.join(home,"wakes.log"),"a").write(json.dumps(q)+"\n")
                if os.path.exists(os.path.join(home,"wake-decline")):
                    conn.sendall((json.dumps(dict(ok=True,data=dict(woken=False,reason="nothing_to_tell")))+"\n").encode()); conn.close(); continue
                conn.sendall((json.dumps(dict(ok=True,data=dict(woken=True)))+"\n").encode()); conn.close()
                out(dict(type="agent_start"))
                append(dict(type="custom_message",customType="oh-resume-catch-up",display=True,content="woken",details=dict(schema_version=1,woke=q["reason"],processes=[],spinoffs=[])))
                out(dict(type="agent_end")); out(dict(type="agent_settled"))
                continue
            if q.get("op")=="runs_moved":
                open(os.path.join(home,"runs-moved.log"),"a").write(json.dumps(q)+"\n")
                names=[r["run_id"]+(" "+json.dumps(r["title"]) if r.get("title") else "") for r in q.get("runs",[])]
                details=dict(schema_version=1,id=q["id"],to=q["to"],runs=q.get("runs",[]))
                if q.get("to_title"): details["to_title"]=q["to_title"]
                if q.get("stopped_processes"): details["stopped_processes"]=q["stopped_processes"]
                append(dict(type="custom_message",customType="oh-runs-moved",display=True,
                    content="[Open Habitat] These Taskfleet runs moved to another conversation ("+q["to"]+") and are no longer yours: "+", ".join(names)+". Do not wait for them, answer them or land them.",
                    details=details))
                conn.sendall((json.dumps(dict(ok=True,data=dict(written=True)))+"\n").encode()); conn.close()
                continue
            if q.get("op")=="handoff_process_stopped":
                open(os.path.join(home,"handoff-stopped-source.log"),"a").write(json.dumps(q)+"\n")
                append(dict(type="custom_message",customType="oh-handoff-process-stop",display=False,
                    content="[Open Habitat] Synthetic source stop notice",details=dict(schema_version=1,handoff_id=q["handoff_id"],processes=q.get("stopped_processes",[]))))
                conn.sendall((json.dumps(dict(ok=True,data=dict(written=True,told=True)))+"\n").encode()); conn.close()
                continue
            if q.get("op")=="handoff_questions_open":
                open(os.path.join(home,"handoff-questions.log"),"a").write(json.dumps(q)+"\n")
                keys=[]
                try:
                    existing={}
                    if os.path.exists(path):
                        for line in open(path):
                            try: e=json.loads(line)
                            except Exception: continue
                            d=e.get("data") or {}
                            if e.get("type")=="custom" and e.get("customType")=="oh-open-question" and d.get("action")=="open" and d.get("moved_from")==q.get("from") and d.get("handoff_id")==q.get("handoff_id"):
                                existing[d.get("entry_key") or e.get("id")]=True
                    for question in q.get("questions",[]):
                        key=question["entry_key"]
                        if not existing.get(key):
                            data=dict(schema_version=1,action="open",entry_key=key,moved_from=q.get("from"),handoff_id=q.get("handoff_id"),text=question["text"],options=question.get("options",[]))
                            for field in ("opened_at","details","effects","recommended","ready","offers"):
                                if field in question: data[field]=question[field]
                            append(dict(type="custom",customType="oh-open-question",data=data))
                        keys.append(key)
                    conn.sendall((json.dumps(dict(ok=True,data=dict(written=True,keys=keys)))+"\n").encode()); conn.close()
                except Exception:
                    conn.sendall((json.dumps(dict(ok=True,data=dict(written=False,keys=keys,reason="native_write_failed")))+"\n").encode()); conn.close()
                continue
            if q.get("op")=="handoff_questions_close":
                open(os.path.join(home,"handoff-questions.log"),"a").write(json.dumps(q)+"\n")
                keys=[]
                try:
                    open_keys={}
                    if os.path.exists(path):
                        for line in open(path):
                            try: e=json.loads(line)
                            except Exception: continue
                            d=e.get("data") or {}
                            if e.get("type")=="custom" and e.get("customType")=="oh-open-question" and d.get("schema_version")==1:
                                if d.get("action")=="open": open_keys[d.get("entry_key") or e.get("id")]=True
                                elif d.get("action")=="close": open_keys.pop(d.get("entry_key"),None)
                    for question in q.get("questions",[]):
                        key=question["entry_key"]
                        if open_keys.get(key):
                            append(dict(type="custom",customType="oh-open-question",data=dict(schema_version=1,action="close",entry_key=key,moved_to=q.get("moved_to"),reason="moved",handoff_id=q.get("handoff_id"))))
                            keys.append(key)
                    conn.sendall((json.dumps(dict(ok=True,data=dict(written=True,keys=keys)))+"\n").encode()); conn.close()
                except Exception:
                    conn.sendall((json.dumps(dict(ok=True,data=dict(written=False,keys=keys,reason="native_write_failed")))+"\n").encode()); conn.close()
                continue
            if q.get("op")=="conversation_handoff":
                open(os.path.join(home,"handoff-opening.log"),"a").write(json.dumps(q)+"\n")
                if os.path.exists(os.path.join(home,"handoff-deliver-false")):
                    conn.sendall((json.dumps(dict(ok=True,data=dict(delivered=False)))+"\n").encode()); conn.close()
                    continue
                if os.path.exists(os.path.join(home,"handoff-no-proof")):
                    conn.sendall((json.dumps(dict(ok=True,data=dict(delivered=True)))+"\n").encode()); conn.close()
                    continue
                hold=os.path.join(home,"handoff-proof-hold")
                if os.path.exists(hold):
                    conn.sendall((json.dumps(dict(ok=True,data=dict(delivered=True)))+"\n").encode()); conn.close()
                    def late(hold=hold, q=q):
                        while os.path.exists(hold): time.sleep(.02)
                        out(dict(type="agent_start"))
                        content="[Open Habitat] Synthetic handoff\n\n"+q["prompt"]
                        append(dict(type="custom_message",customType="oh-conversation-handoff",display=True,
                            content=content,details=dict(id=q["handoff_id"])))
                        ms=int(time.time()*1000)
                        append(dict(type="message",message=dict(role="assistant",content=[dict(type="text",text="ok")],timestamp=ms,stopReason="stop")))
                        out(dict(type="message_end",message=dict(role="assistant",stopReason="stop")))
                        out(dict(type="agent_end")); out(dict(type="agent_settled"))
                    threading.Thread(target=late,daemon=True).start()
                    continue
                out(dict(type="agent_start"))
                content="[Open Habitat] Synthetic handoff\n\n"+q["prompt"]
                if q.get("stopped_processes"):
                    content="[Open Habitat] Synthetic handoff stopped "+json.dumps(q["stopped_processes"])+"\n\n"+q["prompt"]
                append(dict(type="custom_message",customType="oh-conversation-handoff",display=True,
                    content=content,details=dict(id=q["handoff_id"])))
                out(dict(type="agent_end")); out(dict(type="agent_settled"))
                conn.sendall((json.dumps(dict(ok=True,data=dict(delivered=True)))+"\n").encode()); conn.close()
                continue
            if q.get("op")=="scheduled_wake":
                # A scheduled wake: logged, and its message becomes a turn as
                # the companion's sendMessage does.
                open(os.path.join(home,"scheduled.log"),"a").write(json.dumps(q)+"\n")
                conn.sendall((json.dumps(dict(ok=True,data=dict(woken=True)))+"\n").encode()); conn.close()
                out(dict(type="agent_start"))
                append(dict(type="custom_message",customType="oh-scheduled-wake",display=True,content="wake",details=dict(schema_version=1,**q["wake"])))
                ms=int(time.time()*1000)
                append(dict(type="message",message=dict(role="assistant",content=[dict(type="text",text="herätty")],timestamp=ms,stopReason="stop")))
                out(dict(type="agent_end")); out(dict(type="agent_settled"))
                continue
            if q.get("op") in ("upgrade_notice","upgrade_notice_withdraw"):
                # The upgrade announcement: logged, answered with upgrade-outcome
                # (told by default).
                open(os.path.join(home,"upgrade.log"),"a").write(json.dumps(q)+"\n")
                op=os.path.join(home,"upgrade-outcome")
                outcome=open(op).read().strip() if os.path.exists(op) else "told"
                conn.sendall((json.dumps(dict(ok=True,data=dict(outcome=outcome if q["op"]=="upgrade_notice" else "withdrawn")))+"\n").encode()); conn.close()
                continue
            if q.get("op")=="wake_tell":
                open(os.path.join(home,"tell.log"),"a").write(json.dumps(q)+"\n")
                conn.sendall((json.dumps(dict(ok=True,data=dict(told=True)))+"\n").encode()); conn.close()
                continue
            if q.get("op")=="archive_release":
                conn.sendall((json.dumps(dict(ok=True,data=dict(result="released")))+"\n").encode()); conn.close()
                continue
            if q.get("op")=="shutdown":
                if q.get("person") is True:
                    append(dict(type="custom",customType="oh-person-stop",data=dict(schema_version=1)))
                if q.get("restart") is True and os.path.exists(os.path.join(home,"prompt-hold")):
                    # The daemon's own stop under a running turn: the companion's
                    # restart mark, written stop-delay seconds into the stop.
                    sd=os.path.join(home,"stop-delay")
                    if os.path.exists(sd): time.sleep(float(open(sd).read()))
                    append(dict(type="custom",customType="oh-restart-stop",data=dict(schema_version=1)))
                child=proc_state["child"]
                if child is not None and not proc_state["stopped"]:
                    child.kill()
                    try: child.wait(timeout=2)
                    except Exception: pass
                proc_state["stopped"]=True
                conn.sendall((json.dumps(dict(ok=True,data=dict(result="stopped")))+"\n").encode()); conn.close()
                continue
            if q.get("op")=="archive_stop" and q.get("waits_only") is True:
                recs=background_records() or []
                agreed={x["id"]:x["token"] for x in q.get("processes",[])}
                targets=[p for p in recs if agreed.get(p["id"])=="pt_"+str(p["startTime"]) and direct_wait(p["command"])]
                if os.path.exists(os.path.join(home,"background-wait-fail")):
                    conn.sendall((json.dumps(dict(ok=True,data=dict(result="failed",stopped=[],remaining=[brief(p) for p in targets])))+"\n").encode()); conn.close()
                    continue
                for p in targets: proc_state["stopped_waits"].add(p["id"])
                conn.sendall((json.dumps(dict(ok=True,data=dict(result="stopped",stopped=[brief(p) for p in targets])))+"\n").encode()); conn.close()
                continue
            if q.get("op")=="archive_stop":
                recs=background_records() or []
                delay_path=os.path.join(home,"background-stop-delay")
                if os.path.exists(delay_path):
                    open(os.path.join(home,"background-stop-started"),"w").write("1")
                    time.sleep(float(open(delay_path).read()))
                if os.path.exists(os.path.join(home,"background-auto-wait-stop")):
                    for p in recs:
                        p["auto_wait"]=flag_value("background-auto-wait-stop", p.get("auto_wait",False))
                if os.path.exists(os.path.join(home,"background-arrives")):
                    extra=dict(id="proc_3c4d",name="myöhäinen",command="sleep 99",status="running",startTime=3)
                    recs=recs+[extra]
                    conn.sendall((json.dumps(dict(ok=True,data=dict(result="refused",processes=[brief(p) for p in recs])))+"\n").encode()); conn.close()
                    continue
                if os.path.exists(os.path.join(home,"background-ignore")):
                    conn.sendall((json.dumps(dict(ok=True,data=dict(result="failed",stopped=[],remaining=[brief(p) for p in recs])))+"\n").encode()); conn.close()
                    continue
                agreed={x["id"]:x["token"] for x in q.get("processes",[])}
                work=[p for p in recs if not p.get("auto_wait")]
                if any(agreed.get(p["id"])!="pt_"+str(p["startTime"]) for p in work):
                    conn.sendall((json.dumps(dict(ok=True,data=dict(result="refused",processes=[brief(p) for p in work])))+"\n").encode()); conn.close()
                    continue
                child=proc_state["child"]
                if child is not None and not proc_state["stopped"]:
                    child.kill()
                    try: child.wait(timeout=2)
                    except Exception: pass
                proc_state["stopped"]=True
                conn.sendall((json.dumps(dict(ok=True,data=dict(result="stopped",stopped=[brief(p) for p in recs])))+"\n").encode()); conn.close()
                continue
            recs=background_records()
            if recs is None:
                data=dict(protocol=99)
            else:
                data=dict(protocol=1,records=recs)
            conn.sendall((json.dumps(dict(ok=True,data=data))+"\n").encode()); conn.close()
    threading.Thread(target=bridge,daemon=True).start()
for line in sys.stdin:
    r=json.loads(line)
    if r["type"]=="get_state":
        p=os.path.join(home,"start-delay")
        if os.path.exists(p): time.sleep(float(open(p).read()))
        provider,model,thinking=current_provider,current_model,current_thinking
        if "--model" in args and os.path.exists(os.path.join(home,"ready-model-fallback")):
            provider,model="openai-codex","fake"
        out(dict(type="response",id=r["id"],command="get_state",success=True,data=dict(model=dict(provider=provider,id=model),thinkingLevel=thinking)))
    elif r["type"]=="set_model":
        current_provider,current_model=r["provider"],r["modelId"]
        out(dict(type="response",id=r["id"],command="set_model",success=True,data=dict(provider=current_provider,id=current_model)))
    elif r["type"]=="set_thinking_level":
        current_thinking=r["level"]
        out(dict(type="response",id=r["id"],command="set_thinking_level",success=True))
    elif r["type"]=="prompt":
        ack_hold=os.path.join(home,"prompt-ack-hold")
        if os.path.exists(os.path.join(home,"prompt-reject")):
            if os.path.exists(ack_hold):
                open(os.path.join(home,"prompt-reject-seen"),"w").close()
                while os.path.exists(ack_hold): time.sleep(.02)
            out(dict(type="response",id=r["id"],command="prompt",success=False)); continue
        if os.path.exists(os.path.join(home,"prompt-exit")): sys.exit(4)
        open(os.path.join(home,"prompts.log"),"a").write(json.dumps(r["message"])+"\n")
        defer_ack=os.path.exists(ack_hold)
        if not defer_ack: out(dict(type="response",id=r["id"],command="prompt",success=True))
        out(dict(type="agent_start"))
        if os.path.exists(os.path.join(home,"first-flush-on-term")):
            import signal
            def flush_on_term(_signal, _frame):
                append(dict(type="message",message=dict(role="user",content=r["message"])))
                append(dict(type="message",message=dict(role="assistant",content=[],stopReason="aborted")))
                open(os.path.join(home,"first-flush-written"),"w").close()
                block=os.path.join(home,"first-flush-hold-exit")
                while os.path.exists(block): time.sleep(.02)
                sys.exit(0)
            signal.signal(signal.SIGTERM, flush_on_term)
            open(os.path.join(home,"term-handler-ready"),"w").close()
        while os.path.exists(os.path.join(home,"prompt-hold")): time.sleep(.02)
        ms=int(time.time()*1000)
        append(dict(type="message",message=dict(role="user",content=r["message"],timestamp=ms)))
        refuse=os.path.join(home,"prompt-refuse-model")
        refused=os.path.exists(refuse) and open(refuse).read().strip()==current_provider+"/"+current_model
        if refused:
            content=[dict(type="text",text="I have started the work")] if os.path.exists(os.path.join(home,"prompt-refuse-output")) else []
            error="You have hit your ChatGPT usage limit. Try again in ~45 min."
            append(dict(type="message",message=dict(role="assistant",provider=current_provider,model=current_model,content=content,timestamp=ms,stopReason="error",errorMessage=error)))
            if os.path.exists(os.path.join(home,"prompt-refuse-twice")):
                append(dict(type="message",message=dict(role="assistant",provider=current_provider,model=current_model,content=[],timestamp=ms,stopReason="error",errorMessage=error)))
        else:
            append(dict(type="message",message=dict(role="assistant",provider=current_provider,model=current_model,content=[dict(type="text",text="ok")],timestamp=ms,stopReason="stop")))
        if r["message"]=="Fixture: open questions":
            append(dict(type="custom",customType="oh-open-question",data=dict(schema_version=1,action="open",text="Which day should we meet?",options=["Tuesday","Wednesday"],details="Pick one day.",effects=["Tuesday works.","Wednesday works."],recommended=1,ready=[dict(question="Can both days work?",answer="Yes, the sample room is free.")],offers=["v"+"a"*26])))
            append(dict(type="custom",customType="oh-open-question",data=dict(schema_version=1,action="open",text="What budget should we use?")))
        for kind in ("steering","followUp"):
            while QUEUE[kind]:
                text=QUEUE[kind].pop(0); queue_update()
                append(dict(type="message",message=dict(role="user",content=text,timestamp=ms)))
        out(dict(type="agent_end"))
        out(dict(type="agent_settled"))
        if defer_ack:
            while os.path.exists(ack_hold): time.sleep(.02)
            out(dict(type="response",id=r["id"],command="prompt",success=True))
    elif r["type"]=="get_commands":
        out(dict(type="response",id=r["id"],command="get_commands",success=True,data=dict(commands=COMMANDS)))
    elif r["type"]=="bash":
        # Answered when the command ends; other requests are answered meanwhile.
        # "forever" runs until abort_bash.
        open(os.path.join(home,"bash.log"),"a").write(json.dumps(dict(command=r["command"],exclude=r.get("excludeFromContext"),cwd=os.getcwd()))+"\n")
        import threading
        def run(r=r):
            out(dict(type="bash_execution_update",id=r["id"],delta="out\n"))
            cancelled=False
            while "forever" in r["command"] and not os.path.exists(os.path.join(home,"bash-abort")): time.sleep(.02)
            if "forever" in r["command"]: cancelled=True; os.remove(os.path.join(home,"bash-abort"))
            data=dict(output="out\n",cancelled=cancelled,truncated=False)
            if not cancelled: data["exitCode"]=3 if "fail" in r["command"] else 0
            if os.path.exists(os.path.join(home,"bash-history")):
                append(dict(type="message",message=dict(role="bashExecution",command=r["command"],**data,excludeFromContext=r.get("excludeFromContext",False))))
            out(dict(type="response",id=r["id"],command="bash",success=True,data=data))
        threading.Thread(target=run,daemon=True).start()
    elif r["type"]=="abort_bash":
        open(os.path.join(home,"bash-abort"),"w").write("1")
        out(dict(type="response",id=r["id"],command="abort_bash",success=True))
    elif r["type"] in ("steer","follow_up"):
        QUEUE["steering" if r["type"]=="steer" else "followUp"].append(r["message"]); queue_update()
        out(dict(type="response",id=r["id"],command=r["type"],success=True))
    elif r["type"]=="clear_queue":
        had=QUEUE; QUEUE=dict(steering=[],followUp=[]); queue_update()
        out(dict(type="response",id=r["id"],command="clear_queue",success=True,data=had))
    else:
        out(dict(type="response",id=r["id"],command=r["type"],success=True))
`

type heldHarness struct {
	t         *testing.T
	root      string
	workspace string
	cfg       transport.Config
	runtime   *core.PiRuntimeConfig
}

func newHeldHarness(t *testing.T) *heldHarness {
	t.Helper()
	if os.Geteuid() == 0 {
		t.Skip("requires nonroot")
	}
	if _, err := os.Stat("/usr/bin/python3"); err != nil {
		t.Skip("requires python3 for the synthetic Pi")
	}
	root := t.TempDir()
	if err := os.MkdirAll(filepath.Join(root, "src", "project"), 0700); err != nil {
		t.Fatal(err)
	}
	script := filepath.Join(root, "fake-pi")
	if err := os.WriteFile(script, []byte(heldFakePi), 0700); err != nil {
		t.Fatal(err)
	}
	name := "synthetic"
	if u, err := user.Current(); err == nil {
		name = u.Username
	}
	cfg := transport.Config{Home: root, UID: os.Geteuid(), Username: name, Provider: "github", Subject: "1"}
	return &heldHarness{t: t, root: root, cfg: cfg, workspace: opaque("ws_", cfg.Provider+":"+cfg.Subject+":project"), runtime: &core.PiRuntimeConfig{Node: script, Entry: filepath.Join(root, "pi", "entry"), Manifest: filepath.Join(root, "pi", "manifest")}}
}

const heldLiveLimit = 4

// daemon starts one controller incarnation; cancelling it is a daemon stop.
func (h *heldHarness) daemon() (*ConversationController, context.CancelFunc) {
	ctx, cancel := context.WithCancel(context.Background())
	c := ConversationHandlerWithFixtureRuntime(ctx, h.cfg, func(*http.Request) bool { return true }, func(context.Context) string { return "connected" }, h.root, h.runtime)
	c.writerProc = h.t.TempDir() // No writers outside this synthetic account.
	// A small limit keeps the boundary tests to a few synthetic Pi children;
	// TestMoreThanTenConversationsWorkAtOnce runs the production default.
	c.mu.Lock()
	c.maxLive = heldLiveLimit
	c.mu.Unlock()
	// Cancelling alone shuts down in the background; close Pi before the
	// stop returns, so nothing still writes when the temporary home goes.
	// A wake or schedule change moves the timers on a goroutine of its own,
	// which reads the home and the site's facts; it ends before the stop
	// returns too, so it never reads into the next test.
	return c, func() { c.shutdown(); cancel(); c.wakeWork.Wait() }
}

func (h *heldHarness) post(handler func(http.ResponseWriter, *http.Request), body string) *httptest.ResponseRecorder {
	r := httptest.NewRequest("POST", "http://unix/x", strings.NewReader(body))
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	handler(w, r)
	return w
}

func (h *heldHarness) send(c *ConversationController, id, text, command string) *httptest.ResponseRecorder {
	b, _ := json.Marshal(map[string]string{"message": text, "command_id": command})
	return h.post(func(w http.ResponseWriter, r *http.Request) { c.sendKind(w, r, id, "send") }, string(b))
}

type heldStatus struct {
	State        string `json:"state"`
	WorkspaceID  string `json:"workspace_id"`
	StartProblem string `json:"start_problem"`
	SendReceipt  string `json:"send_receipt"`
	Held         []struct {
		CommandID string `json:"command_id"`
		Text      string `json:"text"`
	} `json:"held"`
}

func (h *heldHarness) status(c *ConversationController, id string) (int, heldStatus) {
	w := httptest.NewRecorder()
	c.observe(w, httptest.NewRequest("GET", "http://unix/status", nil), id)
	var view heldStatus
	_ = json.Unmarshal(w.Body.Bytes(), &view)
	return w.Code, view
}

func (h *heldHarness) receipt(c *ConversationController, id, command string) string {
	c.mu.Lock()
	defer c.mu.Unlock()
	if s := c.sessions[id]; s != nil {
		return s.receipts[command]
	}
	return ""
}

func (h *heldHarness) lines(name string) []string {
	b, err := os.ReadFile(filepath.Join(h.root, name))
	if err != nil {
		return nil
	}
	return strings.Split(strings.TrimSpace(string(b)), "\n")
}

// prompts returns the native prompt texts the synthetic Pi received, in order.
func (h *heldHarness) prompts() []string {
	var out []string
	for _, line := range h.lines("prompts.log") {
		var text string
		if json.Unmarshal([]byte(line), &text) != nil {
			h.t.Fatalf("prompt log line %q", line)
		}
		out = append(out, text)
	}
	return out
}

func (h *heldHarness) eventually(label string, ok func() bool) {
	h.t.Helper()
	h.eventuallyWithin(15*time.Second, label, ok)
}

func (h *heldHarness) eventuallyWithin(wait time.Duration, label string, ok func() bool) {
	h.t.Helper()
	deadline := time.Now().Add(wait)
	for !ok() {
		if time.Now().After(deadline) {
			h.t.Fatalf("timed out: %s", label)
		}
		time.Sleep(20 * time.Millisecond)
	}
}

func (h *heldHarness) create(c *ConversationController) string {
	w := h.post(c.create, fmt.Sprintf(`{"workspace_id":%q}`, h.workspace))
	if w.Code != 200 {
		h.t.Fatalf("create: %d %s", w.Code, w.Body.String())
	}
	var reply struct {
		AgentID string `json:"agent_id"`
		State   string `json:"state"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &reply); err != nil || reply.State != "starting" {
		h.t.Fatalf("create reply: %s", w.Body.String())
	}
	return strings.TrimPrefix(reply.AgentID, "pi:")
}

func (h *heldHarness) setFile(name, value string) {
	h.t.Helper()
	path := filepath.Join(h.root, name)
	if value == "" {
		_ = os.Remove(path)
		return
	}
	if err := os.WriteFile(path, []byte(value), 0600); err != nil {
		h.t.Fatal(err)
	}
}

const (
	heldA = "aaaaaaaa-0000-4000-8000-00000000000a"
	heldB = "aaaaaaaa-0000-4000-8000-00000000000b"
	heldC = "aaaaaaaa-0000-4000-8000-00000000000c"
	heldD = "aaaaaaaa-0000-4000-8000-00000000000d"
	heldE = "aaaaaaaa-0000-4000-8000-00000000000e"
	heldF = "aaaaaaaa-0000-4000-8000-00000000000f"
)

// Creation replies before Pi is ready. Messages sent meanwhile are held under
// their command IDs, reach Pi as one joined prompt, and are never sent twice.
func TestHeldMessagesJoinIntoOnePromptWhileCreating(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("start-delay", "1.5")
	c, stop := h.daemon()
	defer stop()
	began := time.Now()
	id := h.create(c)
	if elapsed := time.Since(began); elapsed > time.Second {
		t.Fatalf("create waited %s for Pi to become ready", elapsed)
	}
	for _, m := range [][2]string{{"Ensimmäinen", heldA}, {"Toinen", heldB}} {
		if w := h.send(c, id, m[0], m[1]); w.Code != 200 || !strings.Contains(w.Body.String(), `"held"`) {
			t.Fatalf("held send: %d %s", w.Code, w.Body.String())
		}
	}
	// A resend of a held message after a lost reply is that message again:
	// still held, and held once.
	if w := h.send(c, id, "Ensimmäinen", heldA); w.Code != 200 || !strings.Contains(w.Body.String(), `"held"`) {
		t.Fatalf("a repeated command ID: %d %s", w.Code, w.Body.String())
	}
	if _, view := h.status(c, id); view.State != "starting" || len(view.Held) != 2 || view.Held[0].CommandID != heldA || view.Held[1].Text != "Toinen" {
		t.Fatalf("status while starting: %+v", view)
	}
	h.eventually("held prompt accepted", func() bool {
		return h.receipt(c, id, heldA) == "accepted" && h.receipt(c, id, heldB) == "accepted"
	})
	h.eventually("turn settled", func() bool { _, v := h.status(c, id); return v.State == "idle" })
	if prompts := h.prompts(); len(prompts) != 1 || prompts[0] != "Ensimmäinen\n\nToinen" {
		t.Fatalf("native prompts: %q", prompts)
	}
	if _, view := h.status(c, id); len(view.Held) != 0 {
		t.Fatalf("delivered messages still held: %+v", view.Held)
	}
}

// After a daemon restart a browser conversation opens as stopped history;
// opening it starts nothing. Stop before Pi runs returns exactly the held text
// and leaves no Pi running. The next send resumes and delivers exactly once.
func TestHeldMessagesAcrossDaemonRestart(t *testing.T) {
	h := newHeldHarness(t)
	first, stopFirst := h.daemon()
	id := h.create(first)
	if w := h.send(first, id, "Alku", heldA); w.Code != 200 {
		t.Fatalf("first send: %d %s", w.Code, w.Body.String())
	}
	h.eventually("first turn settled", func() bool {
		_, v := h.status(first, id)
		return v.State == "idle" && h.receipt(first, id, heldA) == "accepted"
	})
	stopFirst()
	h.eventually("first incarnation's Pi reaped", func() bool {
		first.mu.Lock()
		defer first.mu.Unlock()
		return first.sessions[id].dead
	})

	second, stopSecond := h.daemon()
	defer stopSecond()
	launches := len(h.lines("launches.log"))
	code, view := h.status(second, id)
	if code != 200 || view.State != "stopped" || view.WorkspaceID != h.workspace || len(view.Held) != 0 {
		t.Fatalf("stopped status: %d %+v", code, view)
	}
	time.Sleep(200 * time.Millisecond)
	if got := len(h.lines("launches.log")); got != launches {
		t.Fatalf("opening a stopped conversation launched Pi: %d -> %d", launches, got)
	}

	// Stop before Pi runs: the message comes back and Pi does not stay running.
	h.setFile("start-delay", "1.5")
	if w := h.send(second, id, "Peruttava", heldB); w.Code != 200 || !strings.Contains(w.Body.String(), `"held"`) {
		t.Fatalf("lazy send: %d %s", w.Code, w.Body.String())
	}
	w := h.post(func(w http.ResponseWriter, r *http.Request) { second.cancelHeld(w, r, id) }, fmt.Sprintf(`{"command_id":%q}`, heldC))
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"returned":[{"command_id":"`+heldB+`","text":"Peruttava"}]`) {
		t.Fatalf("cancel held: %d %s", w.Code, w.Body.String())
	}
	if got := h.receipt(second, id, heldB); got != "cancelled" {
		t.Fatalf("cancelled receipt: %s", got)
	}
	h.eventually("lazily started Pi stopped again", func() bool {
		second.mu.Lock()
		s := second.sessions[id]
		done := s.dead && s.state == "stopped"
		second.mu.Unlock()
		return done
	})
	if prompts := h.prompts(); len(prompts) != 1 {
		t.Fatalf("a cancelled message reached Pi: %q", prompts)
	}

	// The next send resumes the native session and is delivered once.
	h.setFile("start-delay", "")
	if w := h.send(second, id, "Jatko", heldD); w.Code != 200 || !strings.Contains(w.Body.String(), `"held"`) {
		t.Fatalf("resume send: %d %s", w.Code, w.Body.String())
	}
	h.eventually("resumed prompt accepted", func() bool { return h.receipt(second, id, heldD) == "accepted" })
	h.eventually("resumed turn settled", func() bool { _, v := h.status(second, id); return v.State == "idle" })
	if prompts := h.prompts(); len(prompts) != 2 || prompts[1] != "Jatko" {
		t.Fatalf("native prompts after resume: %q", prompts)
	}
	// A delivered message sent again is observed, not delivered again.
	if w := h.send(second, id, "Jatko", heldD); w.Code != 200 || !strings.Contains(w.Body.String(), `"pending"`) {
		t.Fatalf("a delivered command ID sent again: %d %s", w.Code, w.Body.String())
	}
	time.Sleep(200 * time.Millisecond)
	if prompts := h.prompts(); len(prompts) != 2 || h.receipt(second, id, heldD) != "accepted" {
		t.Fatalf("a delivered command ID reached Pi again: %q", prompts)
	}
}

// The person types (a wake) and sends into a stopped conversation; the two
// requests reach the daemon in either order. When the send has already
// started Pi for its held message, the wake still keeps Pi up: taking the
// message back before Pi runs leaves the woken Pi running.
func TestAWakeDuringAHeldStartKeepsPiUp(t *testing.T) {
	h := newHeldHarness(t)
	first, stopFirst := h.daemon()
	id := h.create(first)
	if w := h.send(first, id, "Alku", heldA); w.Code != 200 {
		t.Fatalf("first send: %d %s", w.Code, w.Body.String())
	}
	h.eventually("first turn settled", func() bool {
		_, v := h.status(first, id)
		return v.State == "idle" && h.receipt(first, id, heldA) == "accepted"
	})
	stopFirst()
	second, stopSecond := h.daemon()
	defer stopSecond()
	h.setFile("start-delay", "1")
	if w := h.send(second, id, "Peruttava", heldB); w.Code != 200 || !strings.Contains(w.Body.String(), `"held"`) {
		t.Fatalf("held send: %d %s", w.Code, w.Body.String())
	}
	if code, state := h.wake(second, id); code != 200 || state != "starting" {
		t.Fatalf("wake during the held start: %d %s", code, state)
	}
	w := h.post(func(w http.ResponseWriter, r *http.Request) { second.cancelHeld(w, r, id) }, fmt.Sprintf(`{"command_id":%q}`, heldC))
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"returned":[{"command_id":"`+heldB+`","text":"Peruttava"}]`) {
		t.Fatalf("cancel held: %d %s", w.Code, w.Body.String())
	}
	h.eventually("woken Pi up and idle", func() bool { _, v := h.status(second, id); return v.State == "idle" })
	time.Sleep(200 * time.Millisecond)
	if _, v := h.status(second, id); v.State != "idle" || !h.live(second, id) {
		t.Fatalf("the woken Pi stopped with the taken-back message: %+v", v)
	}
	if prompts := h.prompts(); len(prompts) != 1 {
		t.Fatalf("a taken-back message reached Pi: %q", prompts)
	}
}

// A send can install its starting handle while the wake proves ownership.
// The wake must adopt that start, not return a conflict and leave it lazy.
func TestAWakeOvertakenDuringProofKeepsPiUp(t *testing.T) {
	h := newHeldHarness(t)
	first, stopFirst := h.daemon()
	id := h.create(first)
	if w := h.send(first, id, "Alku", heldA); w.Code != 200 {
		t.Fatalf("first send: %d %s", w.Code, w.Body.String())
	}
	h.eventually("first turn settled", func() bool {
		_, v := h.status(first, id)
		return v.State == "idle" && h.receipt(first, id, heldA) == "accepted"
	})
	stopFirst()
	c, stop := h.daemon()
	defer stop()
	h.setFile("start-delay", "1")
	wake := make(chan int, 1)
	func() {
		// Hold the census after continuation has acquired the owner fence but
		// before it installs a handle. A held send can publish its handle
		// without that fence; its child must wait for the wake's proof permit.
		c.helperCensus.Lock()
		defer c.helperCensus.Unlock()
		// The probe below takes the fence itself for a moment. A wake that
		// meets the probe there is refused: that one starts over.
		var probing atomic.Bool
		probing.Store(true)
		go func() {
			for {
				code, _ := h.wake(c, id)
				if code == 200 || !probing.Load() {
					wake <- code
					return
				}
				time.Sleep(20 * time.Millisecond)
			}
		}()
		h.eventually("wake holds the owner fence", func() bool {
			owner, err := acquirePiOwnership(h.root, id)
			if err != nil {
				probing.Store(false)
				return true
			}
			_ = owner.release()
			return false
		})
		if w := h.send(c, id, "Peruttava", heldB); w.Code != 200 || !strings.Contains(w.Body.String(), `"held"`) {
			t.Fatalf("held send: %d %s", w.Code, w.Body.String())
		}
	}()
	select {
	case code := <-wake:
		if code != 200 {
			t.Fatalf("wake overtaken by send: HTTP %d", code)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("wake did not answer")
	}
	w := h.post(func(w http.ResponseWriter, r *http.Request) { c.cancelHeld(w, r, id) }, fmt.Sprintf(`{"command_id":%q}`, heldC))
	if w.Code != 200 || h.receipt(c, id, heldB) != "cancelled" {
		t.Fatalf("cancel held: %d %s", w.Code, w.Body.String())
	}
	h.eventually("woken Pi stays up", func() bool {
		_, v := h.status(c, id)
		return v.State == "idle" && h.live(c, id)
	})
	if prompts := h.prompts(); len(prompts) != 1 {
		t.Fatalf("a taken-back message reached Pi: %q", prompts)
	}
}

// The write itself must reject a newer message, even if the status that
// sent the deferred Stop still described the original held batch or turn.
func TestHeldStopCannotActOnLaterMessages(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("start-delay", "1")
	h.setFile("prompt-hold", "1")
	c, stop := h.daemon()
	defer stop()
	defer h.setFile("prompt-hold", "")
	id := h.create(c)
	for _, command := range []string{heldA, heldB} {
		if w := h.send(c, id, "Held example", command); w.Code != 200 {
			t.Fatalf("held send: %d %s", w.Code, w.Body.String())
		}
	}
	body := fmt.Sprintf(`{"command_id":%q,"stop_target":{"instance":%q,"messages":[%q]}}`, heldC, c.journal.instance, heldA)
	refused := func(name string, w *httptest.ResponseRecorder) {
		t.Helper()
		if w.Code != 409 || !strings.Contains(w.Body.String(), `"stop_target_changed"`) {
			t.Fatalf("%s: %d %s", name, w.Code, w.Body.String())
		}
	}
	refused("cancel includes an unobserved message", h.post(func(w http.ResponseWriter, r *http.Request) { c.cancelHeld(w, r, id) }, body))
	h.eventually("joined prompt accepted", func() bool { return h.receipt(c, id, heldB) == "accepted" })
	refused("clear of a different prompt", h.post(func(w http.ResponseWriter, r *http.Request) { c.clearQueue(w, r, id) }, strings.TrimSuffix(body, "}")+`,"unanswered":true}`))
	refused("abort of a different prompt", h.post(func(w http.ResponseWriter, r *http.Request) { c.abort(w, r, id) }, body))
	h.setFile("prompt-hold", "")
	h.eventually("the prompt still settles", func() bool { _, v := h.status(c, id); return v.State == "idle" })
	if prompts := h.prompts(); len(prompts) != 1 || prompts[0] != "Held example\n\nHeld example" {
		t.Fatalf("deferred Stop changed the prompt: %q", prompts)
	}
}

// A direct send's command ID is also a valid Stop target. The same fence
// that protects a later turn must still let the intended one be stopped.
func TestDirectPromptStopMatchesItsTurn(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("prompt-hold", "1")
	c, stop := h.daemon()
	defer stop()
	defer h.setFile("prompt-hold", "")
	id := h.create(c)
	h.eventually("Pi ready for direct send", func() bool {
		_, v := h.status(c, id)
		return v.State == "idle"
	})
	if w := h.send(c, id, "Direct example", heldA); w.Code != 200 || !strings.Contains(w.Body.String(), `"pending"`) {
		t.Fatalf("direct send: %d %s", w.Code, w.Body.String())
	}
	h.eventually("direct prompt accepted", func() bool { return h.receipt(c, id, heldA) == "accepted" })
	body := fmt.Sprintf(`{"command_id":%q,"stop_target":{"instance":%q,"messages":[%q]}}`, heldB, c.journal.instance, heldA)
	if w := h.post(func(w http.ResponseWriter, r *http.Request) { c.abort(w, r, id) }, body); w.Code != 200 {
		t.Fatalf("stop direct prompt: %d %s", w.Code, w.Body.String())
	}
	h.setFile("prompt-hold", "")
	h.eventually("the intended turn ends", func() bool { _, v := h.status(c, id); return v.State == "idle" })
}

// A steer can still await its receipt when the held turn settles and an
// extension starts the next one. The receipt makes that turn accepted while
// promptIDs still names the held message, so only settlement ends the target.
func TestHeldStopEndsWithItsTurn(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("start-delay", "0.5")
	h.setFile("prompt-hold", "1")
	c, stop := h.daemon()
	defer stop()
	defer h.setFile("prompt-hold", "")
	id := h.create(c)
	if w := h.send(c, id, "Held example", heldA); w.Code != 200 || !strings.Contains(w.Body.String(), `"held"`) {
		t.Fatalf("held send: %d %s", w.Code, w.Body.String())
	}
	target := &heldStopTarget{Instance: c.journal.instance, Messages: []string{heldA}}
	h.eventually("the held turn is the target", func() bool {
		c.mu.Lock()
		defer c.mu.Unlock()
		s := c.sessions[id]
		return s.runActive && target.matchesTurn(c, s)
	})
	c.mu.Lock()
	s := c.sessions[id]
	c.beginPrompt(s, "steer", []string{heldB})
	c.mu.Unlock()
	h.setFile("prompt-hold", "")
	h.eventually("the held turn settles under the pending steer", func() bool {
		c.mu.Lock()
		defer c.mu.Unlock()
		return s.settled && s.state == "pending"
	})
	s.rpc.events <- json.RawMessage(`{"type":"agent_start"}`)
	h.eventually("the next turn runs", func() bool {
		c.mu.Lock()
		defer c.mu.Unlock()
		return s.runActive && !s.settled
	})
	c.finishPrompt(s, "steer", []string{heldB}, "Steer example", nil, "accepted", false, nil)
	c.mu.Lock()
	state, ids := s.state, strings.Join(s.promptIDs, ",")
	c.mu.Unlock()
	if state != "accepted" || ids != heldA {
		t.Fatalf("next turn: state=%s prompt=%s", state, ids)
	}
	body := fmt.Sprintf(`{"command_id":%q,"stop_target":{"instance":%q,"messages":[%q]}`, heldC, target.Instance, heldA)
	for name, w := range map[string]*httptest.ResponseRecorder{
		"clear": h.post(func(w http.ResponseWriter, r *http.Request) { c.clearQueue(w, r, id) }, body+`,"unanswered":true}`),
		"abort": h.post(func(w http.ResponseWriter, r *http.Request) { c.abort(w, r, id) }, body+"}"),
	} {
		if w.Code != 409 || !strings.Contains(w.Body.String(), `"stop_target_changed"`) {
			t.Fatalf("%s reached the next turn: %d %s", name, w.Code, w.Body.String())
		}
	}
}

// Messages kept apart are separate prompts: while Pi works on the first, the
// daemon still holds the second. The same target takes back what is held and
// interrupts the turn.
func TestHeldStopEndsBothPartsOfASplitBatch(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("start-delay", "1")
	h.setFile("prompt-hold", "1")
	c, stop := h.daemon()
	defer stop()
	defer h.setFile("prompt-hold", "")
	id := h.create(c)
	for _, m := range [][2]string{{heldA, "First example"}, {heldB, "Second example"}} {
		if w := h.send(c, id, m[1], m[0]); w.Code != 200 {
			t.Fatalf("held send: %d %s", w.Code, w.Body.String())
		}
	}
	c.mu.Lock()
	c.sessions[id].held[0].alone = true // as one restored from Pi's queue is
	c.mu.Unlock()
	h.eventually("Pi works on the first alone", func() bool {
		_, v := h.status(c, id)
		return v.State == "accepted" && len(v.Held) == 1 && v.Held[0].CommandID == heldB
	})
	stopBody := func(command string) string {
		return fmt.Sprintf(`{"command_id":%q,"stop_target":{"instance":%q,"messages":[%q,%q]}}`, command, c.journal.instance, heldA, heldB)
	}
	w := h.post(func(w http.ResponseWriter, r *http.Request) { c.cancelHeld(w, r, id) }, stopBody(heldC))
	if w.Code != 200 || !strings.Contains(w.Body.String(), "Second example") || strings.Contains(w.Body.String(), "First example") {
		t.Fatalf("cancel: %d %s", w.Code, w.Body.String())
	}
	if w := h.post(func(w http.ResponseWriter, r *http.Request) { c.abort(w, r, id) }, stopBody(heldD)); w.Code != 200 {
		t.Fatalf("abort: %d %s", w.Code, w.Body.String())
	}
	h.setFile("prompt-hold", "")
	h.eventually("the turn ends", func() bool { _, v := h.status(c, id); return v.State == "idle" })
	if prompts := h.prompts(); len(prompts) != 1 || prompts[0] != "First example" {
		t.Fatalf("prompts: %q", prompts)
	}
}

// A held prompt Pi refused has no turn and no settlement. A turn Pi then
// starts by itself is not the one a deferred Stop named.
func TestHeldStopEndsWithARefusedPrompt(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("start-delay", "0.5")
	h.setFile("prompt-reject", "1")
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	if w := h.send(c, id, "Held example", heldA); w.Code != 200 || !strings.Contains(w.Body.String(), `"held"`) {
		t.Fatalf("held send: %d %s", w.Code, w.Body.String())
	}
	h.eventually("the held prompt is refused", func() bool { _, v := h.status(c, id); return v.State == "rejected" })
	c.mu.Lock()
	s := c.sessions[id]
	c.mu.Unlock()
	s.rpc.events <- json.RawMessage(`{"type":"agent_start"}`)
	h.eventually("a native turn runs", func() bool {
		c.mu.Lock()
		defer c.mu.Unlock()
		return s.runActive && s.state == "accepted"
	})
	body := fmt.Sprintf(`{"command_id":%q,"stop_target":{"instance":%q,"messages":[%q]}}`, heldC, c.journal.instance, heldA)
	if w := h.post(func(w http.ResponseWriter, r *http.Request) { c.abort(w, r, id) }, body); w.Code != 409 || !strings.Contains(w.Body.String(), `"stop_target_changed"`) {
		t.Fatalf("abort reached a native turn: %d %s", w.Code, w.Body.String())
	}
}

// The same race before the held start has replaced the dead handle with a
// child: taking the message back after the wake leaves the start running.
func TestAWakeBeforeTheHeldChildExistsKeepsTheStart(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	c.mu.Lock()
	s := c.sessions[id]
	// What a held send to a stopped conversation leaves while it still proves
	// ownership, after awake made the start the person's.
	s.state, s.dead, s.lazy = "starting", true, false
	s.held = []heldMessage{{id: heldB, text: "Peruttava"}}
	c.mu.Unlock()
	w := h.post(func(w http.ResponseWriter, r *http.Request) { c.cancelHeld(w, r, id) }, fmt.Sprintf(`{"command_id":%q}`, heldC))
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"returned":[{"command_id":"`+heldB+`","text":"Peruttava"}]`) {
		t.Fatalf("cancel held: %d %s", w.Code, w.Body.String())
	}
	c.mu.Lock()
	state, cancelled, held := s.state, s.startupCancelled, len(s.held)
	c.mu.Unlock()
	if state != "starting" || cancelled || held != 0 {
		t.Fatalf("the woken start was cancelled with its messages: state=%s cancelled=%v held=%d", state, cancelled, held)
	}
}

// A failed start keeps every held message; a retry joins them with the next.
func TestHeldMessagesSurviveFailedStart(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	h.setFile("start-fail", "1")
	id := h.create(c)
	if w := h.send(c, id, "Säilyy", heldE); w.Code != 200 {
		t.Fatalf("held send: %d %s", w.Code, w.Body.String())
	}
	h.eventually("start failed", func() bool { _, v := h.status(c, id); return v.State == "start_failed" })
	if _, view := h.status(c, id); len(view.Held) != 1 || view.Held[0].Text != "Säilyy" || view.StartProblem == "" {
		t.Fatalf("failed start lost the held message: %+v", view)
	}
	if got := h.receipt(c, id, heldE); got != "held" {
		t.Fatalf("receipt after failed start: %s", got)
	}
	h.setFile("start-fail", "")
	if w := h.send(c, id, "Uusi", heldF); w.Code != 200 {
		t.Fatalf("retry send: %d %s", w.Code, w.Body.String())
	}
	h.eventually("retried prompt accepted", func() bool {
		return h.receipt(c, id, heldE) == "accepted" && h.receipt(c, id, heldF) == "accepted"
	})
	if prompts := h.prompts(); len(prompts) != 1 || prompts[0] != "Säilyy\n\nUusi" {
		t.Fatalf("native prompts after retry: %q", prompts)
	}
}

// Terminal history has no browser origin: a send is refused, never held.
func TestHeldRefusesTerminalHistory(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	const id = ownershipTestID
	dir := filepath.Join(h.root, ".pi", "agent", "sessions", "terminal")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	header := fmt.Sprintf("{\"type\":\"session\",\"version\":3,\"id\":%q,\"cwd\":%q}\n", id, filepath.Join(h.root, "src", "project"))
	if err := os.WriteFile(filepath.Join(dir, "x_"+id+".jsonl"), []byte(header), 0600); err != nil {
		t.Fatal(err)
	}
	if code, _ := h.status(c, id); code != 404 {
		t.Fatalf("terminal history offered as resumable: %d", code)
	}
	if w := h.send(c, id, "Ei", heldA); w.Code != 409 {
		t.Fatalf("terminal send: %d %s", w.Code, w.Body.String())
	}
	if len(h.lines("launches.log")) != 0 {
		t.Fatal("terminal send launched Pi")
	}
}

// A joined prompt carries several command IDs. If Pi dies before answering it,
// history, which has neither, says that both are the conversation's own again;
// none stays pending forever.
func TestHeldJoinedReceiptsAllResolveWhenPiDies(t *testing.T) {
	h := newHeldHarness(t)
	h.setFile("start-delay", "1")
	h.setFile("prompt-exit", "1")
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	for _, m := range [][2]string{{"yksi", heldA}, {"kaksi", heldB}} {
		if w := h.send(c, id, m[0], m[1]); w.Code != 200 {
			t.Fatalf("held send: %d %s", w.Code, w.Body.String())
		}
	}
	h.eventually("both receipts resolved", func() bool {
		return h.receipt(c, id, heldA) == "kept" && h.receipt(c, id, heldB) == "kept"
	})
	if left := h.undelivered(c, id); len(left) != 2 || left[0].Text != "yksi" || left[1].Text != "kaksi" {
		t.Fatalf("undelivered: %+v", left)
	}
}

// A direct send to a ready Pi never overtakes messages that are still held:
// they reach Pi first, joined with it, in one prompt.
func TestHeldMessagesGoBeforeADirectSend(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.eventually("ready", func() bool { _, v := h.status(c, id); return v.State == "idle" })
	// The readiness window in which a held message can remain while Pi is idle.
	c.mu.Lock()
	s := c.sessions[id]
	s.held = append(s.held, heldMessage{id: heldA, text: "odottanut"})
	s.commands[heldA] = true
	c.receipt(s, heldA, "held")
	c.mu.Unlock()
	if w := h.send(c, id, "suora", heldB); w.Code != 200 || !strings.Contains(w.Body.String(), `"pending"`) {
		t.Fatalf("direct send: %d %s", w.Code, w.Body.String())
	}
	h.eventually("joined prompt accepted", func() bool {
		return h.receipt(c, id, heldA) == "accepted" && h.receipt(c, id, heldB) == "accepted"
	})
	if prompts := h.prompts(); len(prompts) != 1 || prompts[0] != "odottanut\n\nsuora" {
		t.Fatalf("native prompts: %q", prompts)
	}
}

func TestHeldSendDuringReloadKeepsTheLiveChild(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	id := h.create(c)
	h.eventually("ready", func() bool { _, v := h.status(c, id); return v.State == "idle" })
	c.mu.Lock()
	s := c.sessions[id]
	p := s.rpc
	s.reloading = true
	c.mu.Unlock()
	if w := h.send(c, id, "wait for reload", heldA); w.Code != 200 || !strings.Contains(w.Body.String(), `"held"`) {
		t.Fatalf("send during reload: %d %s", w.Code, w.Body.String())
	}
	c.deliverHeld(s)
	c.mu.Lock()
	state, sameChild, held := s.state, s.rpc == p, len(s.held)
	s.reloading = false
	c.mu.Unlock()
	if state != "idle" || !sameChild || held != 1 {
		t.Fatalf("reload disturbed the child: state=%q same=%v held=%d", state, sameChild, held)
	}
	c.deliverHeld(s)
	h.eventually("accepted on the same child", func() bool { return h.receipt(c, id, heldA) == "accepted" })
}

// Pipe EOF can precede Wait, especially under CPU pressure. Neither the event
// drain nor readiness failure may advertise a retry while the old child still
// holds its writer lock.
func TestFailedStartWaitsForChildReapBeforeRetry(t *testing.T) {
	for _, action := range []string{"fail", "cancel", "cancel_then_retry"} {
		t.Run(action, func(t *testing.T) {
			inR, inW, err := os.Pipe()
			if err != nil {
				t.Fatal(err)
			}
			defer inR.Close()
			defer inW.Close()
			outR, outW, err := os.Pipe()
			if err != nil {
				t.Fatal(err)
			}
			defer outR.Close()
			defer outW.Close()
			p := &piRPC{in: inW, out: outR, done: make(chan struct{}), exited: make(chan struct{}), events: make(chan json.RawMessage)}
			close(p.done)
			close(p.events)
			s := &conversation{id: "startup", rpc: p, state: "starting", lazy: true, held: []heldMessage{{id: heldE, text: "keep"}}, commands: make(map[string]bool)}
			c := &ConversationController{sessions: map[string]*conversation{s.id: s}}
			c.drain(s)
			c.mu.Lock()
			state := s.state
			c.mu.Unlock()
			if state != "starting" {
				t.Errorf("EOF advertised %q before child reap", state)
			}
			// Exercise readiness independently of the event drain's state change.
			s.state = "starting"
			finished := make(chan struct{})
			go func() { c.awaitReady(s); close(finished) }()
			defer func() {
				select {
				case <-p.exited:
				default:
					close(p.exited)
				}
				<-finished
			}()
			deadline := time.After(3 * time.Second)
			for !p.closing.Load() {
				select {
				case <-deadline:
					t.Fatal("readiness failure did not close RPC")
				default:
					time.Sleep(time.Millisecond)
				}
			}
			c.mu.Lock()
			state = s.state
			held := len(s.held)
			c.mu.Unlock()
			if state != "starting" || held != 1 {
				t.Fatalf("before reap: state=%q held=%d", state, held)
			}
			if action != "fail" {
				// The reaper can mark the old child dead before cleanup publishes.
				c.mu.Lock()
				s.dead = true
				c.mu.Unlock()
				w := httptest.NewRecorder()
				r := httptest.NewRequest("POST", "http://unix/cancel", strings.NewReader(fmt.Sprintf(`{"command_id":%q}`, heldF)))
				r.Header.Set("Content-Type", "application/json")
				c.cancelHeld(w, r, s.id)
				if w.Code != 200 || s.state != "stopped" || !s.startupCancelled {
					t.Fatalf("cancel: %d state=%q fenced=%v", w.Code, s.state, s.startupCancelled)
				}
				if action == "cancel_then_retry" {
					// holdLocked reuses the old handle while startHeld proves the
					// replacement. A late old-child failure must not fail that retry.
					c.mu.Lock()
					s.state = "starting"
					c.mu.Unlock()
				}
			}
			close(p.exited)
			c.watch(s)
			<-finished
			switch action {
			case "fail":
				if s.state != "start_failed" || len(s.held) != 1 || s.held[0].text != "keep" {
					t.Fatalf("after reap: state=%q held=%v", s.state, s.held)
				}
			case "cancel", "cancel_then_retry":
				want := "stopped"
				if action == "cancel_then_retry" {
					want = "starting"
				}
				if s.state != want || len(s.held) != 0 || s.startProblem != "" {
					t.Fatalf("late failure after cancellation: state=%q held=%v problem=%q", s.state, s.held, s.startProblem)
				}
			}

		})
	}
}
