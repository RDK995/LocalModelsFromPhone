import math, re, html
T="/Users/ryankenny/.claude/jobs/19e4cb85/tmp"
INK="#13233A"; ACC="#2F5BEA"; AMB="#F5B400"; MUT="#4B5D73"; CARD="#FFFFFF"; PAPER="#E8EDF2"; HAIR="#B5C2D0"
CX=800; R=255; C1=690; C2=1270; D=round(R/math.sqrt(2))  # corner offset
NW,NH=250,92
out=[]
def bez(p0,p1,p2,p3,t):
    u=1-t
    x=u**3*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t**3*p3[0]
    y=u**3*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t**3*p3[1]
    dx=3*u*u*(p1[0]-p0[0])+6*u*t*(p2[0]-p1[0])+3*t*t*(p3[0]-p2[0])
    dy=3*u*u*(p1[1]-p0[1])+6*u*t*(p2[1]-p1[1])+3*t*t*(p3[1]-p2[1])
    return x,y,math.degrees(math.atan2(dy,dx))
def arrow(x,y,rot,fill,s=1.0):
    return f'<path d="M {-16*s} {-12*s} L {14*s} 0 L {-16*s} {12*s} L {-8*s} 0 Z" fill="{fill}" transform="translate({x:.1f} {y:.1f}) rotate({rot:.1f})"/>'
# corner points
TL1=(CX-D,C1-D); TR1=(CX+D,C1-D); BR1=(CX+D,C1+D); BL1=(CX-D,C1+D)
TL2=(CX-D,C2-D); TR2=(CX+D,C2-D); BR2=(CX+D,C2+D); BL2=(CX-D,C2+D)
# lobe discs
out.append(f'<circle cx="{CX}" cy="{C1}" r="{R+42}" fill="#D5DFF3"/>')
out.append(f'<circle cx="{CX}" cy="{C2}" r="{R+42}" fill="{INK}"/>')
# faint orbit rings
out.append(f'<circle cx="{CX}" cy="{C1}" r="{R+42}" fill="none" stroke="#B4C4E6" stroke-width="1.5"/>')
# lobe labels on disc edge


# arcs top lobe (clockwise, sweep=1)
def arc(a,b,sweep,col,w=5):
    return f'<path d="M {a[0]} {a[1]} A {R} {R} 0 0 {sweep} {b[0]} {b[1]}" fill="none" stroke="{col}" stroke-width="{w}" stroke-linecap="round"/>'
out.append(arc(TL1,TR1,1,ACC)); out.append(arc(TR1,BR1,1,ACC)); out.append(arc(BL1,TL1,1,ACC))
out.append(arc(TL2,BL2,0,AMB)); out.append(arc(BL2,BR2,0,AMB)); out.append(arc(BR2,TR2,0,AMB))
# arrowheads at arc midpoints
out.append(arrow(CX,C1-R,0,ACC)); out.append(arrow(CX+R,C1,90,ACC)); out.append(arrow(CX-R,C1,-90,ACC))
out.append(arrow(CX-R,C2,90,AMB)); out.append(arrow(CX,C2+R,0,AMB)); out.append(arrow(CX+R,C2,-90,AMB))
# crossing arms
k=95
a1=(BR1,(BR1[0]-k,BR1[1]+k),(TL2[0]+k,TL2[1]-k),TL2)
a2=(TR2,(TR2[0]-k,TR2[1]-k),(BL1[0]+k,BL1[1]+k),BL1)
out.append(f'<path d="M {a2[0][0]} {a2[0][1]} C {a2[1][0]} {a2[1][1]}, {a2[2][0]} {a2[2][1]}, {a2[3][0]} {a2[3][1]}" fill="none" stroke="{AMB}" stroke-width="6" stroke-linecap="round"/>')
out.append(f'<path d="M {a1[0][0]} {a1[0][1]} C {a1[1][0]} {a1[1][1]}, {a1[2][0]} {a1[2][1]}, {a1[3][0]} {a1[3][1]}" fill="none" stroke="{PAPER}" stroke-width="16" stroke-linecap="round"/>')
out.append(f'<path d="M {a1[0][0]} {a1[0][1]} C {a1[1][0]} {a1[1][1]}, {a1[2][0]} {a1[2][1]}, {a1[3][0]} {a1[3][1]}" fill="none" stroke="{ACC}" stroke-width="6" stroke-linecap="round"/>')
for arm,col,t in ((a1,ACC,0.70),(a2,AMB,0.70)):
    x,y,r=bez(*arm,t); out.append(arrow(x,y,r,col,1.15))
# hand-off labels
mid=(C1+C2)/2
out.append(f'<g transform="translate({CX+70} {mid-6})"><rect x="0" y="-20" width="196" height="32" rx="16" fill="{ACC}"/><text x="98" y="2" class="pill" text-anchor="middle" fill="#fff">FIX GOES IN ↓</text></g>')
out.append(f'<g transform="translate({CX-266} {mid-6})"><rect x="0" y="-20" width="196" height="32" rx="16" fill="{AMB}"/><text x="98" y="2" class="pill" text-anchor="middle" fill="{INK}">DONE COMES BACK ↑</text></g>')
# hubs
def hub_top():
    w,h=330,206; x0,y0=CX-w/2,C1-h/2+6
    items=["5 rounds with no pass","a fix would weaken a test","a milestone is BLOCKED","a step fails twice in a row","the real server is busy"]
    g=[f'<g transform="translate({x0} {y0})"><rect width="{w}" height="{h}" rx="16" fill="{CARD}" stroke="{INK}" stroke-width="2" stroke-dasharray="8 6"/>',
       f'<text x="{w/2}" y="34" class="hubt" text-anchor="middle">STOPS FOR A HUMAN WHEN</text>']
    for i,t in enumerate(items):
        g.append(f'<circle cx="26" cy="{62+i*29}" r="6" fill="{AMB}" stroke="{INK}" stroke-width="1.5"/><text x="44" y="{68+i*29}" class="hubd">{t}</text>')
    g.append('</g>'); return ''.join(g)
def hub_bot():
    w,h=330,104; x0,y0=CX-w/2,C2+34-h/2
    return (f'<g transform="translate({x0} {y0})"><rect id="hubfix" width="{w}" height="{h}" rx="16" fill="#1E3250" stroke="{AMB}" stroke-width="2" stroke-dasharray="8 6"/>'
       f'<text x="{w/2}" y="32" class="hubt" text-anchor="middle" style="fill:{AMB}">FIX CYCLE</text>'
       f'<text x="{w/2}" y="62" class="hubd" text-anchor="middle" style="fill:#E6ECF5">Review findings go back through</text>'
       f'<text x="{w/2}" y="86" class="hubd" text-anchor="middle" style="fill:#E6ECF5">build, test and verify again</text></g>')
def A(a,b,sw): return f"M {a[0]} {a[1]} A {R} {R} 0 0 {sw} {b[0]} {b[1]}"
def Cb(arm): return f"M {arm[0][0]} {arm[0][1]} C {arm[1][0]} {arm[1][1]}, {arm[2][0]} {arm[2][1]}, {arm[3][0]} {arm[3][1]}"
fpath=(f"M {TR2[0]} {TR2[1]} L {TR2[0]+5} {TR2[1]+48} C {TR2[0]+5} {C2-40}, {CX+150} {C2-30}, {CX+130} {C2-18} "
       f"L {CX-120} {C2+86} C {CX-150} {C2+100}, {BL2[0]+50} {BL2[1]-110}, {BL2[0]+40} {BL2[1]-52} L {BL2[0]} {BL2[1]}")
mp={"p1":A(TL1,TR1,1),"p2":A(TR1,BR1,1),"p3":Cb(a1),"p4":A(TL2,BL2,0),"p5":A(BL2,BR2,0),"p6":A(BR2,TR2,0),"p7":fpath,"p8":Cb(a2),"p9":A(BL1,TL1,1)}
out.append('<g id="motion" fill="none" stroke="none">'+''.join(f'<path id="{k}" d="{v}"/>' for k,v in mp.items())+'</g>')
out.append(f'<g id="ball" transform="translate({TL1[0]} {TL1[1]})"><circle id="ballhalo" r="34" fill="{ACC}" opacity="0.28"/><circle id="ballcore" r="17" fill="{ACC}" stroke="#FFFFFF" stroke-width="5"/></g>')
out.append(hub_bot())
out.append(f'<text x="{CX}" y="{C1-22}" class="ik" text-anchor="middle" style="fill:{ACC}">LOOP 1</text><text x="{CX}" y="{C1+30}" class="lt" text-anchor="middle" style="fill:{INK}">The eval loop</text>')
out.append(f'<text x="{CX}" y="{C2-92}" class="ik" text-anchor="middle" style="fill:{AMB}">LOOP 2</text><text x="{CX}" y="{C2-44}" class="lt" text-anchor="middle" style="fill:#FFFFFF">The harness</text>')
# findings arrows (dashed) REVIEW -> hub -> BUILD+TEST
out.append(f'<path d="M {TR2[0]+5} {TR2[1]+48} C {TR2[0]+5} {C2-40}, {CX+150} {C2-30}, {CX+130} {C2-18}" fill="none" stroke="{AMB}" stroke-width="2.5" stroke-dasharray="3 8" stroke-linecap="round"/>')
out.append(f'<path d="M {CX-120} {C2+86} C {CX-150} {C2+100}, {BL2[0]+50} {BL2[1]-110}, {BL2[0]+40} {BL2[1]-52}" fill="none" stroke="{AMB}" stroke-width="2.5" stroke-dasharray="3 8" stroke-linecap="round"/>')
x,y,r=bez((CX-120,C2+86),(CX-150,C2+100),(BL2[0]+50,BL2[1]-110),(BL2[0]+40,BL2[1]-52),0.98); out.append(arrow(x,y,r,AMB,0.8))
x,y,r=bez((TR2[0]+5,TR2[1]+48),(TR2[0]+5,C2-40),(CX+150,C2-30),(CX+130,C2-18),0.98); out.append(arrow(x,y,r,AMB,0.8))
# nodes
def node(p,num,title,role,dark=False,nid=''):
    x0,y0=p[0]-NW/2,p[1]-NH/2
    stroke = INK if not dark else AMB
    return (f'<g transform="translate({x0} {y0})"><rect id="hl-{nid}" x="-12" y="-12" width="{NW+24}" height="{NH+24}" rx="22" fill="{ACC}" opacity="0"/><rect id="nb-{nid}" width="{NW}" height="{NH}" rx="14" fill="{CARD}" stroke="{stroke}" stroke-width="3"/>'
            f'<text x="20" y="40" class="nn" fill="{ACC if not dark else "#B07F00"}">{num}</text><text x="64" y="40" class="nt">{title}</text>'
            f'<text x="20" y="70" class="nr">{role}</text></g>')
out.append(node(TL1,"01","RUN","run evals and monitor",nid="run"))
out.append(node(TR1,"02","DIAGNOSE","fresh Claude session",nid="diag"))
out.append(node(BR1,"03","PLAN FIX","fresh Claude session",nid="plan"))
out.append(node(BL1,"04","RESTART","test server, new commit",nid="restart"))
out.append(node(TL2,"H1","PLAN TASKS","orchestrator agent",True,nid="tasks"))
out.append(node(BL2,"H2","BUILD + TEST","worker agents",True,nid="build"))
out.append(node(BR2,"H3","VERIFY","verifier agent",True,nid="verify"))
out.append(node(TR2,"H4","REVIEW","reviewer agent",True,nid="review"))
# side boxes
BW=392; BX_L=36; BX_R=1600-36-BW
def box(side,cy,tag,title,lines,col):
    bh=46+4*27+14
    x0 = BX_L if side=="L" else BX_R
    y0 = cy-bh/2
    g=[f'<g transform="translate({x0} {y0:.0f})"><rect width="{BW}" height="{bh}" rx="12" fill="{CARD}" stroke="{HAIR}" stroke-width="1.5"/>',
       f'<rect x="0" y="0" width="{BW}" height="38" rx="12" fill="{col}"/><rect x="0" y="26" width="{BW}" height="12" fill="{col}"/>',
       f'<text x="18" y="26" class="bt" fill="{"#fff" if col!=AMB else INK}">{tag}</text>',
       f'<text x="{BW-18}" y="26" class="bs" text-anchor="end" fill="{"#DCE5FF" if col!=AMB else INK}">{title}</text>']
    for i,l in enumerate(lines):
        yy=64+i*27
        g.append(f'<rect x="18" y="{yy-8}" width="7" height="7" fill="{col}"/><text x="34" y="{yy}" class="bl">{l}</text>')
    g.append('</g>')
    # leader
    if side=="L": lx1,lx2=x0+BW,None
    else: lx1=x0
    return ''.join(g), (x0+BW if side=="L" else x0, cy)
leaders=[]
def place(side,node_pt,tag,title,lines,col):
    s,anchor=box(side,node_pt[1],tag,title,lines,col)
    out.insert(0, s)  # draw boxes below everything? keep them under leaders
    nx = node_pt[0]-NW/2 if side=="L" else node_pt[0]+NW/2
    leaders.append(f'<path d="M {anchor[0]} {anchor[1]} L {nx} {node_pt[1]}" stroke="{INK}" stroke-width="1.5" stroke-dasharray="1 5" stroke-linecap="round"/><circle cx="{anchor[0]}" cy="{anchor[1]}" r="4.5" fill="{INK}"/><circle cx="{nx}" cy="{node_pt[1]}" r="4.5" fill="{INK}"/>')
place("L",TL1,"01 · RUN","eval runner",[
 "Fixed feature + fixed answers per run",
 "Local Qwen models plan, test and code",
 "Logs every request, job and model call"],ACC)
place("R",TR1,"02 · DIAGNOSE","frontier model",[
 "Fresh context: run folder + source only",
 "Writes a diagnostic report",
 "Classifies fix: code / prompt / both",
 "Code fixes first, prompts last"],ACC)
place("R",BR1,"03 · PLAN FIX","frontier model",[
 "Dated requirement amendment (FR/AC)",
 "Exactly one milestone per fix",
 "Stops if a test assertion must change",
 "Plain-English update to phone (ntfy)"],ACC)
place("L",BL1,"04 · RESTART","driver",[
 "Restart test server on the new commit",
 "Move leftover test project aside",
 "Regenerate round log + run table",
 "Re-run the same feature"],ACC)
place("L",TL2,"H1 · PLAN TASKS","orchestrator",[
 "Fresh session per milestone",
 "Sizes the milestone, splits tasks",
 "Routes each task to a worker by tier",
 "Implements nothing itself"],AMB)
place("L",BL2,"H2 · BUILD + TEST","worker",[
 "Red, green, refactor on every task",
 "Failing test written first",
 "Focused validation before returning",
 "Replay gate: 51 saved replies, no worse"],AMB)
place("R",BR2,"H3 · VERIFY","verifier",[
 "Re-runs each task's command itself",
 "Records exit status + output verbatim",
 "Checks edits stayed in allowed files",
 "Never takes the worker's word for it"],AMB)
place("R",TR2,"H4 · REVIEW","reviewer",[
 "Fresh context: diff, requirements,",
 "acceptance criteria. Nothing else",
 "Evidence-based verdict per criterion",
 "Max 8 sessions, then loop stops"],AMB)
def info(side,y,k,kcol,title,lines,chips=None):
    x = 56 if side=="L" else 1544
    a = "start" if side=="L" else "end"
    s=[f'<text x="{x}" y="{y}" class="ik" text-anchor="{a}" style="fill:{kcol}">{k}</text>']
    yy=y+40
    if title: s.append(f'<text x="{x}" y="{yy}" class="it" text-anchor="{a}">{title}</text>'); yy+=34
    else: yy-=4
    if chips:
        widths=[len(c)*10+24 for c in chips]; tot=sum(widths)+ (len(chips)-1)*28
        cx0 = x if side=="L" else x-tot
        for i,(c,w) in enumerate(zip(chips,widths)):
            fill = AMB if c=="DONE" else INK
            tc = INK if c=="DONE" else "#FFFFFF"
            s.append(f'<rect id="chip-{c}" x="{cx0}" y="{yy-22}" width="{w}" height="32" rx="7" fill="{fill}"/><text x="{cx0+w/2}" y="{yy}" class="chip" text-anchor="middle" style="fill:{tc}">{c}</text>')
            cx0+=w
            if i<len(chips)-1: s.append(f'<text x="{cx0+14}" y="{yy}" class="chip" text-anchor="middle" style="fill:{INK}">→</text>'); cx0+=28
        yy+=36
    for l in lines:
        s.append(f'<text x="{x}" y="{yy}" class="il" text-anchor="{a}">{l}</text>'); yy+=27
    return ''.join(s)
gapT=(C1-D+84+C1+D-84)/2; gapB=(C2-D+84+C2+D-84)/2
body = '\n'.join(out) + '\n' + '\n'.join(leaders)
# header + footer
hdr = f'''
<g id="status" transform="translate(800 372)"><rect id="stbg" x="-300" y="-26" width="600" height="52" rx="26" fill="{INK}"/><circle id="stdot" cx="-270" cy="0" r="9" fill="{ACC}"/><text id="sttext" x="12" y="7" class="st" text-anchor="middle" style="fill:#FFFFFF">RUN · local model builds the feature</text></g>
<text x="66" y="158" class="h1" fill="{INK}">The ‘figure of 8’ – <tspan fill="{ACC}">agentic self-healing</tspan></text>
<text x="70" y="230" class="sub2" fill="{MUT}">Teacher–student: using frontier models to train local coding agents</text>
'''
lessons=[("LESSON 1","The model was rarely the problem.",["Most failures traced back to my own","checks and plumbing."]),
         ("LESSON 2","Fix code, not prompts.",["Prompt tweaks regressed.","Deterministic fixes stuck."]),
         ("LESSON 3","Keep builder and judge apart.",["Diagnoser, verifier and reviewer never","see how the code was built."])]
ftr=[f'<line x1="70" y1="1612" x2="1530" y2="1612" stroke="{INK}" stroke-width="3"/>']
for i,(k,h,ls) in enumerate(lessons):
    x=70+i*495
    ftr.append(f'<text x="{x}" y="1656" class="lk" fill="{ACC}">{k}</text><text x="{x}" y="1698" class="lh" fill="{INK}">{h}</text>')
    for j,l in enumerate(ls): ftr.append(f'<text x="{x}" y="{1734+j*30}" class="lp" fill="{MUT}">{l}</text>')
chips=["Bun + TypeScript","Ollama · Qwen 35B-A3B","Claude Code, headless","Cucumber checks","git branch per fix","ntfy phone alerts"]
x=70; ftr.append(f'<text x="70" y="1836" class="lk" fill="{MUT}">STACK</text>')
x=170
for c in chips:
    w=len(c)*9.7+28
    ftr.append(f'<rect x="{x}" y="1812" width="{w:.0f}" height="36" rx="18" fill="{CARD}" stroke="{HAIR}" stroke-width="1.5"/><text x="{x+w/2:.0f}" y="1836" class="ch" text-anchor="middle" fill="{INK}">{c}</text>')
    x+=w+10
ftr.append(f'<text x="70" y="1938" class="q" fill="{INK}">Would you let this run unattended on your codebase?</text>')
ftr.append(f'<text x="1530" y="1938" class="nr" text-anchor="end">every step: one fresh session, one retry</text>')
svg=f'<svg viewBox="0 0 1600 1640" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Architecture of a self-fixing test loop drawn as a figure eight. Loop 1, the test loop: run, diagnose, plan fix, then the fix goes into loop 2, the harness: plan tasks, build and test, verify, review, with review findings going round a fix cycle. When the milestone is done it comes back to loop 1: restart the test server and run again. Detail panels describe each step.">' \
    f'<rect width="1600" height="1640" fill="url(#dots)"/>' + hdr + body + '</svg>'
svg=svg.replace('<svg viewBox="0 0 1600 1640" xmlns="http://www.w3.org/2000/svg"', '<svg viewBox="0 0 1600 1640" xmlns="http://www.w3.org/2000/svg"',1)
defs=f'<defs><pattern id="dots" width="34" height="34" patternUnits="userSpaceOnUse"><rect width="34" height="34" fill="{PAPER}"/><circle cx="17" cy="17" r="1.4" fill="#C3CEDA"/></pattern></defs>'
svg=svg.replace('role="img"', 'role="img"',1).replace('<rect width="1600" height="1640" fill="url(#dots)"/>', defs+'<rect width="1600" height="1640" fill="url(#dots)"/>',1)
old=open(T+"/viz/self-fixing-loop.html").read()
caption=re.search(r'<pre id="caption">(.*?)</pre>',old,re.S).group(1)
css=f'''<title>Self-Fixing Test Loop</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=IBM+Plex+Sans:wght@400;500;600&family=JetBrains+Mono:wght@500;700&display=swap">
<style>
/* Layout: one 4:5 card drawn as a single SVG; a figure-eight of two loops is the hero, detail panels flank it, lessons and stack below. Post copy follows. */
:root {{ --paper:{PAPER}; --card:#FFFFFF; --ink:{INK}; --muted:{MUT}; --accent:{ACC}; --amber:{AMB}; --page:#CFD8E1;
  --display:"Archivo","Arial Narrow",system-ui,sans-serif; --body:"IBM Plex Sans",system-ui,-apple-system,sans-serif; --mono:"JetBrains Mono",ui-monospace,Menlo,monospace; color-scheme:light; }}
body {{ background:var(--page); color:var(--ink); font-family:var(--body); }}
.wrap {{ padding-block:32px 64px; padding-left:max(16px, env(safe-area-inset-left, 0px)); padding-right:max(16px, env(safe-area-inset-right, 0px)); display:flex; flex-direction:column; align-items:center; gap:28px; }}
.card {{ width:min(1080px,100%); aspect-ratio:1600/1640; max-width:100%; display:block; }}
.card svg {{ width:100%; height:100%; display:block; }}
svg .eb {{ font-family:var(--mono); font-weight:700; font-size:22px; letter-spacing:.16em; }}
svg .h1 {{ font-family:var(--display); font-weight:850; font-stretch:72%; font-size:94px; letter-spacing:-.01em; }}
svg .sub2 {{ font-family:var(--body); font-weight:500; font-size:38px; }}
svg .sub {{ font-family:var(--body); font-size:28px; }}
svg .lobe {{ font-family:var(--mono); font-weight:700; font-size:21px; letter-spacing:.18em; }}
svg .pill {{ font-family:var(--mono); font-weight:700; font-size:15px; letter-spacing:.06em; }}
svg .hubt {{ font-family:var(--mono); font-weight:700; font-size:16px; letter-spacing:.14em; fill:var(--ink); }}
svg .hubd {{ font-family:var(--body); font-weight:500; font-size:18px; fill:var(--ink); }}
svg .chip {{ font-family:var(--mono); font-weight:700; font-size:14px; letter-spacing:.06em; }}
svg .nn {{ font-family:var(--mono); font-weight:700; font-size:20px; }}
svg .nt {{ font-family:var(--display); font-weight:800; font-stretch:84%; font-size:27px; letter-spacing:.03em; fill:var(--ink); }}
svg .nr {{ font-family:var(--mono); font-weight:500; font-size:15px; fill:var(--muted); }}
svg .bt {{ font-family:var(--mono); font-weight:700; font-size:16px; letter-spacing:.1em; }}
svg .bs {{ font-family:var(--mono); font-weight:500; font-size:14px; }}
svg .bl {{ font-family:var(--body); font-size:17.5px; fill:var(--ink); }}
svg .lk {{ font-family:var(--mono); font-weight:700; font-size:17px; letter-spacing:.16em; }}
svg .st {{ font-family:var(--mono); font-weight:700; font-size:19px; letter-spacing:.06em; }}
svg .lt {{ font-family:var(--display); font-weight:800; font-stretch:80%; font-size:42px; }}
svg .lh {{ font-family:var(--display); font-weight:800; font-stretch:78%; font-size:31px; }}
svg .ik {{ font-family:var(--mono); font-weight:700; font-size:17px; letter-spacing:.18em; }}
svg .it {{ font-family:var(--display); font-weight:800; font-stretch:80%; font-size:32px; fill:var(--ink); }}
svg .il {{ font-family:var(--mono); font-weight:500; font-size:15.5px; fill:var(--muted); }}
svg .lp {{ font-family:var(--body); font-size:21px; }}
svg .ch {{ font-family:var(--mono); font-weight:500; font-size:15.5px; }}
svg .q {{ font-family:var(--display); font-weight:800; font-stretch:84%; font-size:40px; }}
.post {{ width:min(1080px,100%); background:var(--card); border:1px solid #B7C3CF; border-radius:12px; padding:20px 22px; box-sizing:border-box; display:flex; flex-direction:column; gap:12px; }}
.post header {{ display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; }}
.post h3 {{ margin:0; font-family:var(--display); font-stretch:85%; font-size:20px; }}
.post p.hint {{ margin:0; color:var(--muted); font-size:14px; }}
.post pre {{ margin:0; white-space:pre-wrap; font-family:var(--body); font-size:15px; line-height:1.5; color:var(--ink); max-width:68ch; }}
button {{ font:600 14px var(--body); background:var(--ink); color:#fff; border:0; border-radius:8px; padding:10px 16px; cursor:pointer; }}
button:focus-visible {{ outline:3px solid var(--accent); outline-offset:2px; }}
body.shot .wrap {{ padding:0; }} body.shot .post {{ display:none; }} body.shot {{ background:var(--paper); }}
</style>'''
page=css+f'''
<div class="wrap">
  <div class="card" id="card">{svg}</div>
  <section class="post" aria-labelledby="ph">
    <header><h3 id="ph">Post copy</h3><button id="copy" type="button">Copy text</button></header>
    <p class="hint">Hook in the first two lines, question at the end to pull comments. Check the lessons match your own read before posting.</p>
    <pre id="caption">{caption}</pre>
  </section>
</div>
<script>
if (location.hash === "#shot") document.body.classList.add("shot");
__ANIM__
document.getElementById("copy").addEventListener("click", async (e) => {{
  const text = document.getElementById("caption").textContent;
  try {{ await navigator.clipboard.writeText(text); e.target.textContent = "Copied"; }}
  catch {{ const r = document.createRange(); r.selectNodeContents(document.getElementById("caption")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); e.target.textContent = "Selected, press Cmd+C"; }}
  setTimeout(() => (e.target.textContent = "Copy text"), 2500);
}});
</script>
'''
page=page.replace('__ANIM__', open(T+'/anim.js').read())
open(T+"/viz/self-fixing-loop.html","w").write(page)
open(T+"/viz/preview.html","w").write('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}</style></head><body>'+page+'</body></html>')
