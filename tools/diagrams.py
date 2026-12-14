"""Draws docs/readme/ladder.svg and docs/readme/flow.svg. Usage, from the repo root: python tools/diagrams.py ."""
import io, os, sys
from xml.sax.saxutils import escape

BG, BOX, EDGE, TITLE, SUB, LINE = '#0f1222', '#171b2e', '#333a5e', '#eef0ff', '#9aa2c4', '#8b93b5'
HAIKU, SONNET, OPUS, FABLE, CODE, CHAT, GOOD = '#34d399', '#38bdf8', '#8b5cf6', '#f472b6', '#fbbf24', '#6b8cff', '#34d399'
FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif"


def text(x, y, s, size=15, fill=TITLE, weight=400, anchor='middle'):
    return (f'<text x="{x}" y="{y}" text-anchor="{anchor}" font-size="{size}" font-weight="{weight}" '
            f'fill="{fill}">{escape(s)}</text>')


def lines(x, cy, rows):
    """rows: (string, size, fill, weight). Centred on cy."""
    heights = [r[1] * 1.3 for r in rows]
    y = cy - sum(heights) / 2
    out = []
    for (s, size, fill, weight), h in zip(rows, heights):
        out.append(text(x, round(y + h * 0.76, 1), s, size, fill, weight))
        y += h
    return ''.join(out)


def markers():
    out = ['<defs>']
    for name, colour in (('n', LINE), ('b', CHAT), ('p', FABLE), ('g', GOOD), ('a', CODE), ('v', OPUS), ('s', SONNET)):
        # filled triangle: the main flow
        out.append(f'<marker id="tri-{name}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="9" markerHeight="9" '
                   f'markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="{colour}"/></marker>')
        # open chevron: optional or information
        out.append(f'<marker id="open-{name}" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="13" markerHeight="13" '
                   f'markerUnits="userSpaceOnUse" orient="auto"><path d="M2 1L10 6L2 11" fill="none" stroke="{colour}" '
                   f'stroke-width="2"/></marker>')
        # dot: work handed to a subagent
        out.append(f'<marker id="dot-{name}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="10" markerHeight="10" '
                   f'markerUnits="userSpaceOnUse"><circle cx="5" cy="5" r="4" fill="{colour}"/></marker>')
        # diamond: a loop back
        out.append(f'<marker id="dia-{name}" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="13" markerHeight="13" '
                   f'markerUnits="userSpaceOnUse" orient="auto"><path d="M1 6L6 1L11 6L6 11z" fill="{colour}"/></marker>')
    out.append('</defs>')
    return ''.join(out)


def path(d, colour=LINE, key='n', head='tri', kind='solid', width=2.2):
    dash = {'solid': '', 'dash': ' stroke-dasharray="9 7"', 'dot': ' stroke-dasharray="1.5 7" stroke-linecap="round"'}[kind]
    end = f' marker-end="url(#{head}-{key})"' if head else ''
    w = 3 if kind == 'dot' else width
    return f'<path d="{d}" fill="none" stroke="{colour}" stroke-width="{w}"{dash}{end}/>'


def circle(cx, cy, r, colour, rows, fill=BOX, dash=False, ring=False):
    d = ' stroke-dasharray="7 5"' if dash else ''
    out = ''
    if ring:
        out += f'<circle cx="{cx}" cy="{cy}" r="{r + 7}" fill="none" stroke="{colour}" stroke-opacity="0.35" stroke-width="1.5"/>'
    out += f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}" stroke="{colour}" stroke-width="2.2"{d}/>'
    return out + lines(cx, cy, rows)


def pill(cx, cy, w, h, colour, rows, fill=BOX):
    return (f'<rect x="{cx - w / 2}" y="{cy - h / 2}" width="{w}" height="{h}" rx="{h / 2}" fill="{fill}" '
            f'stroke="{colour}" stroke-width="2.2"/>') + lines(cx, cy, rows)


def oval(cx, cy, rx, ry, colour, rows, fill=BOX):
    return (f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{fill}" stroke="{colour}" stroke-width="2.2"/>'
            + lines(cx, cy, rows))


def T(s, size=16, fill=TITLE, weight=700):
    return (s, size, fill, weight)


def S(s, size=12.5, fill=SUB):
    return (s, size, fill, 400)


def label(x, y, s, colour=SUB, size=12.5):
    w = len(s) * size * 0.55 + 14
    return (f'<rect x="{x - w / 2}" y="{y - 11}" width="{w}" height="21" rx="10.5" fill="{BG}"/>'
            + text(x, y + 4, s, size, colour))


def flow():
    W, H = 1200, 1500
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="{FONT}" '
         'role="img" aria-label="How Pilot Mode works">', markers(), f'<rect width="{W}" height="{H}" rx="18" fill="{BG}"/>']
    o.append(text(600, 42, 'How Pilot Mode works', 24, TITLE, 700))
    # prompt and the three judges
    o.append(pill(600, 100, 230, 60, CHAT, [T('Your prompt'), S('typed as usual')]))
    for d in ('M488 108 C 390 120, 330 140, 312 178', 'M600 132 L 600 168', 'M712 108 C 810 120, 870 140, 888 178'):
        o.append(path(d))
    o.append(circle(300, 262, 80, HAIKU, [T('Judge 1', 17), S('Haiku'), S('how hard, how risky,'), S('its own strand?')], ring=True))
    o.append(circle(600, 256, 80, HAIKU, [T('Judge 2', 17), S('Haiku'), S('which effort'), S('it needs')], ring=True))
    o.append(circle(900, 262, 80, CODE, [T('Judge 3', 17), S('code, no model'), S('risk floor from'), S('what is touched')], dash=True))
    for d in ('M360 326 C 410 390, 450 405, 498 420', 'M600 338 L 600 374', 'M840 326 C 790 390, 750 405, 702 420'):
        o.append(path(d))
    o.append(oval(600, 440, 112, 62, CODE, [T('Picks the route', 17), S('code decides,'), S('never below the floor')]))
    # the two routes
    o.append(path('M500 470 C 390 490, 300 500, 300 556', CHAT, 'b', width=3))
    o.append(path('M700 470 C 810 490, 890 500, 890 556', OPUS, 'v', head='dot', width=3))
    o.append(label(345, 505, 'work stays here', CHAT))
    o.append(label(848, 505, 'work goes to another agent', OPUS))
    o.append(pill(300, 592, 290, 66, CHAT, [T('Effort change', 18), S('your chat, same model always')], fill='#161c38'))
    o.append(pill(890, 592, 290, 66, OPUS, [T('Another agent', 18), S('model and effort both picked')], fill='#1c1838'))

    # ---- left: effort in the chat
    o.append(path('M300 626 L 300 662', CHAT, 'b'))
    o.append(text(300, 682, 'the Haiku effort judge picks one of five, fresh for each task', 13, SUB))
    pts = [('low', 80, 728), ('medium', 188, 752), ('high', 300, 762), ('xhigh', 412, 752), ('max', 520, 728)]
    o.append(path('M80 728 C 170 780, 430 780, 520 728', CHAT, 'b', head=None, kind='dot'))
    for name, x, y in pts:
        o.append(circle(x, y, 37, CHAT, [T(name, 14)]))
    o.append(path('M300 800 L 300 818', CHAT, 'b'))
    o.append(pill(300, 846, 250, 50, CHAT, [T('This prompt’s effort', 15)], fill='#161c38'))
    o.append(oval(150, 944, 118, 46, CODE, [T('Minimums', 14), S('hard or risky work'), S('starts at high')]))
    o.append(oval(450, 944, 118, 46, CHAT, [T('Your /effort', 14), S('wins, for one task')]))
    o.append(oval(150, 1048, 118, 46, FABLE, [T('A check fails', 14), S('one step up,'), S('no further than high')]))
    o.append(oval(450, 1048, 118, 46, GOOD, [T('Follow-up', 14), S('“yes”, “go”: keeps'), S('the running effort')]))
    for d, c, k in (('M150 898 C 154 882, 164 866, 180 860', CODE, 'a'), ('M450 898 C 446 882, 436 866, 420 860', CHAT, 'b'),
                    ('M230 1014 C 282 970, 280 920, 280 876', FABLE, 'p'), ('M370 1014 C 318 970, 320 920, 320 876', GOOD, 'g')):
        o.append(path(d, c, k, head='open', kind='dash'))
    o.append(path('M300 876 L 300 1106', CHAT, 'b', width=3))
    o.append(circle(300, 1178, 68, CHAT, [T('Your chat', 17), S('answers at'), S('that effort')], ring=True))
    # next prompt loops back
    o.append(path('M232 1178 C 60 1190, 14 1100, 14 900 L 14 300 C 14 150, 200 92, 478 92', LINE, 'n', head='dia', kind='dot'))
    o.append(label(120, 1188, 'next prompt'))

    # ---- right: subagent or nested session
    o.append(path('M820 627 C 780 645, 755 655, 745 680', OPUS, 'v', head='dot'))
    o.append(path('M960 627 C 1010 645, 1040 655, 1055 680', SONNET, 's', head='dot'))
    o.append(circle(745, 750, 66, OPUS, [T('Subagent', 17), S('one job,'), S('reports back')]))
    o.append(circle(1055, 750, 66, SONNET, [T('Nested', 17), T('session', 17), S('its own chat')]))
    o.append(text(745, 842, 'when your chat hands work out', 12.5, SUB))
    o.append(text(1055, 842, 'when judge 1 sees its own strand,', 12.5, SUB))
    o.append(text(1055, 860, 'Pilot Mode asks your chat to start one', 12.5, SUB))

    o.append(text(745, 896, 'Model', 15, TITLE, 700))
    for name, note, colour, x, y in (('Haiku', 'search', HAIKU, 668, 946), ('Sonnet', 'most work', SONNET, 745, 962),
                                     ('Opus', 'hard, risky', OPUS, 822, 946)):
        o.append(circle(x, y, 37, colour, [T(name, 13), S(note, 10.5)]))
    o.append(circle(745, 1042, 37, FABLE, [T('Fable', 13), S('if allowed', 10.5)], dash=True))
    o.append(text(1055, 896, 'Model', 15, TITLE, 700))
    o.append(oval(1055, 946, 112, 32, CHAT, [T('same as your chat', 13)]))
    o.append(oval(1055, 1030, 112, 32, HAIKU, [T('or a cheaper one', 13)]))
    o.append(path('M1055 980 L 1055 994', LINE, 'n', head='open', kind='dash'))
    o.append(text(745, 1110, 'picked by the kind of agent, then a', 12.5, SUB))
    o.append(text(745, 1128, 'Haiku tier judge can move it', 12.5, SUB))
    o.append(text(1055, 1110, 'the Haiku tier judge reads the brief;', 12.5, SUB))
    o.append(text(1055, 1128, 'never dearer than your chat', 12.5, SUB))

    # the effort is not picked here: both link to the effort change route on the left
    o.append(path('M1055 1180 C 900 1290, 613 1290, 613 1080 L 613 740 C 613 630, 560 584, 449 584', SONNET, 's'))
    o.append(path('M745 1180 C 640 1180, 597 1150, 597 1050 L 597 740 C 597 650, 550 601, 449 601', OPUS, 'v'))
    o.append(path('M745 1142 L 745 1312', OPUS, 'v', head='dot'))
    o.append(path('M1055 1142 L 1055 1312', SONNET, 's', head='dot'))
    for x, colour in ((745, OPUS), (1055, SONNET)):
        o.append(f'<circle cx="{x}" cy="1180" r="6" fill="{colour}"/>')
    o.append(label(612, 662, 'effort: the same route'))
    o.append(oval(745, 1362, 130, 46, CODE, [T('It runs', 14), S('effort for its own task;'), S('critical work: high or more')]))
    o.append(oval(1055, 1362, 130, 46, CHAT, [T('It runs', 14), S('up to your chat’s effort;'), S('you can open and steer it')]))
    # results come home
    o.append(path('M690 1404 C 560 1480, 330 1420, 312 1250', OPUS, 'v', head='open', kind='dash'))
    o.append(path('M1010 1406 C 820 1484, 290 1486, 268 1244', SONNET, 's', head='open', kind='dash'))
    o.append(label(500, 1424, 'results come back to your chat'))

    o.append(text(600, 1490, 'Solid: the main flow.  Dot end: work handed out.  Dashed: reports and changes.  Dotted: the next turn.', 13, SUB))
    return ''.join(o) + '</svg>\n'


def ladder():
    W, H = 1100, 660
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="{FONT}" '
         f'role="img" aria-label="The Pilot Mode ladder: Haiku, Sonnet, Opus and Fable, each at low, medium, high, xhigh and max effort">',
         f'<rect width="{W}" height="{H}" rx="18" fill="#0d1020"/>',
         text(550, 42, 'Every prompt gets the lightest route that still does the job', 22, TITLE, 700),
         text(550, 68, 'T0 to T4 is how hard the judge rates a task. A label marks the lowest effort that task can run at; the judge can go higher.', 14, SUB)]
    efforts = ['low', 'medium', 'high', 'xhigh', 'max']
    # the minimums of lib/auto.ts optimizeAuto with the shipped config.json, when the effort judge says low
    EASY, HARD, FAILED = 'a fact to a small feature', 'security, migrations', 'an attempt failed'
    cols = [
        ('Haiku', HAIKU, 'quick and mechanical', 200, {'low': ('T0–T2', EASY), 'medium': ('T4', FAILED), 'high': ('T3', HARD)}),
        ('Sonnet', SONNET, 'everyday engineering', 175, {'low': ('T0–T2', EASY), 'high': ('T3–T4', 'risky, or a failed attempt')}),
        ('Opus', OPUS, 'hard or high-stakes', 150, {'low': ('T0–T2', EASY), 'medium': ('T3', HARD), 'high': ('T4', FAILED)}),
        ('Fable', FABLE, 'research-level, long horizon', 125, {}),
    ]
    for i, (name, colour, what, top, stops) in enumerate(cols):
        x, w, bottom = 30 + i * 266, 242, 610
        fable = name == 'Fable'
        dash = ' stroke-dasharray="8 6"' if fable else ''
        o.append(f'<rect x="{x}" y="{top}" width="{w}" height="{bottom - top}" rx="26" fill="#161a30" stroke="{colour}" stroke-width="2"{dash}/>')
        o.append(f'<circle cx="{x + w / 2}" cy="{top}" r="34" fill="#0d1020" stroke="{colour}" stroke-width="2.5"{dash}/>')
        o.append(text(x + w / 2, top + 5, name, 15, colour, 700))
        o.append(text(x + w / 2, top + 58, what, 13.5, '#c3c9ee'))
        for j, effort in enumerate(efforts):
            # low sits at the bottom, max at the top: effort climbs
            y = bottom - 14 - (j + 1) * 54
            stop = stops.get(effort)
            o.append(f'<rect x="{x + 14}" y="{y}" width="{w - 28}" height="46" rx="23" fill="{colour}" fill-opacity="0.2" '
                     f'stroke="{colour}" stroke-width="1.8"/>')
            if stop:
                o.append(f'<rect x="{x + 21}" y="{y + 7}" width="54" height="32" rx="16" fill="{colour}"/>')
                o.append(text(x + 48, y + 28, stop[0], 13, '#0d1020', 800))
                o.append(text(x + 84, y + 20, effort, 15, TITLE, 700, 'start'))
                o.append(text(x + 84, y + 37, stop[1], 11.5, '#c3c9ee', 400, 'start'))
            else:
                o.append(text(x + w / 2, y + 28, effort, 15, '#c3c9ee', 600))
    o.append(text(550, 640, 'Your chat keeps its own model. A separate judge picks a subagent’s model. Fable stays off until /pilot-mode fable on.', 13, SUB))
    return ''.join(o) + '</svg>\n'


if __name__ == '__main__':
    out = os.path.join(sys.argv[1], 'docs', 'readme')
    for name, body in (('flow.svg', flow()), ('ladder.svg', ladder())):
        io.open(os.path.join(out, name), 'w', encoding='utf-8', newline='\n').write(body)
        print(name, len(body))
