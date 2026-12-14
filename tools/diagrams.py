"""Draws docs/readme/ladder.svg and docs/readme/flow.svg. Usage, from the repo root: python tools/diagrams.py ."""
import io, os, sys
from xml.sax.saxutils import escape

BG, BOX, EDGE, TITLE, SUB, LINE = '#0f1222', '#171b2e', '#333a5e', '#eef0ff', '#9aa2c4', '#8b93b5'
HAIKU, SONNET, OPUS, FABLE, CODE, CHAT, GOOD = '#34d399', '#38bdf8', '#8b5cf6', '#f472b6', '#fbbf24', '#6b8cff', '#34d399'
ENDS, ENDS_FILL, JUDGE, JUDGE_FILL = '#f4f6ff', '#2c3254', '#fb923c', '#2a1c17'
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
    W, H = 1200, 1448
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="{FONT}" '
         'role="img" aria-label="How Pilot Mode works">', markers(), f'<rect width="{W}" height="{H}" rx="18" fill="{BG}"/>']
    o.append(text(600, 42, 'How Pilot Mode works', 24, TITLE, 700))
    # prompt and the three judges
    o.append(pill(600, 100, 230, 60, ENDS, [T('Your prompt'), S('typed as usual')], fill=ENDS_FILL))
    for d in ('M488 108 C 390 120, 330 140, 312 178', 'M600 132 L 600 168', 'M712 108 C 810 120, 870 140, 888 178'):
        o.append(path(d))
    o.append(circle(300, 262, 80, JUDGE, [T('Judge 1', 17), S('Haiku'), S('how hard, how risky,'), S('its own strand?')], fill=JUDGE_FILL, ring=True))
    o.append(circle(600, 256, 80, JUDGE, [T('Judge 2', 17), S('Haiku'), S('which effort'), S('it needs')], fill=JUDGE_FILL, ring=True))
    o.append(circle(900, 262, 80, JUDGE, [T('Judge 3', 17), S('code, no model'), S('risk floor from'), S('what is touched')], fill=JUDGE_FILL, dash=True))
    for d in ('M360 326 C 410 390, 450 405, 498 420', 'M600 338 L 600 374', 'M840 326 C 790 390, 750 405, 702 420'):
        o.append(path(d))
    o.append(oval(600, 440, 112, 62, CODE, [T('Picks the route', 17), S('code decides,'), S('never below the floor')]))
    # the two routes
    o.append(path('M500 470 C 390 490, 300 500, 300 556', CHAT, 'b', width=3))
    o.append(path('M700 470 C 810 490, 900 500, 900 556', OPUS, 'v', head='dot', width=3))
    o.append(label(345, 505, 'use this session', CHAT))
    o.append(label(855, 505, 'spawn another AI agent', OPUS))
    o.append(pill(300, 592, 290, 66, CHAT, [T('Effort change', 18), S('the model is set, now the effort')], fill='#161c38'))
    o.append(pill(900, 592, 290, 66, OPUS, [T('Another agent', 18), S('a subagent or a nested session')], fill='#1c1838'))

    # ---- left: effort in the chat
    o.append(path('M300 626 L 300 762', CHAT, 'b'))
    o.append(text(300, 782, 'the Haiku effort judge picks one of five, fresh for each task', 13, SUB))
    pts = [('low', 80, 828), ('medium', 188, 852), ('high', 300, 862), ('xhigh', 412, 852), ('max', 520, 828)]
    o.append(path('M80 828 C 170 880, 430 880, 520 828', CHAT, 'b', head=None, kind='dot'))
    for name, x, y in pts:
        o.append(circle(x, y, 37, CHAT, [T(name, 14)]))
    o.append(path('M300 900 L 300 918', CHAT, 'b'))
    o.append(pill(300, 946, 250, 50, CHAT, [T('This prompt’s effort', 15)], fill='#161c38'))
    o.append(oval(150, 1044, 118, 46, CODE, [T('Minimums', 14), S('hard or risky work'), S('starts at high')]))
    o.append(oval(450, 1044, 118, 46, CHAT, [T('Your /effort', 14), S('wins, for one task')]))
    o.append(oval(150, 1148, 118, 46, FABLE, [T('A check fails', 14), S('one step up,'), S('no further than high')]))
    o.append(oval(450, 1148, 118, 46, GOOD, [T('Follow-up', 14), S('“yes”, “go”: keeps'), S('the running effort')]))
    for d, c, k in (('M150 998 C 154 982, 164 966, 180 960', CODE, 'a'), ('M450 998 C 446 982, 436 966, 420 960', CHAT, 'b'),
                    ('M230 1114 C 282 1070, 280 1020, 280 976', FABLE, 'p'), ('M370 1114 C 318 1070, 320 1020, 320 976', GOOD, 'g')):
        o.append(path(d, c, k, head='open', kind='dash'))
    # ---- right: another agent: which kind, then a model, mirroring the effort side
    for x, lean, name, note in ((790, 850, 'Subagent', 'one job, reports back'), (1010, 950, 'Nested session', 'its own chat')):
        o.append(path(f'M{lean} 626 C {lean} 648, {x} 645, {x} 668', OPUS, 'v'))
        o.append(pill(x, 696, 190, 52, OPUS, [T(name, 15), S(note)], fill='#1c1838'))
        o.append(path(f'M{x} 723 C {x} 748, 900 738, 900 762', OPUS, 'v'))
    # a nested session is a chat of its own: its brief starts again at the top, and it can spawn subagents
    o.append(path('M1105 696 C 1124 690, 1130 660, 1130 620 L 1130 300 C 1130 170, 960 108, 722 106', OPUS, 'v'))
    o.append(text(1118, 430, 'a nested session’s brief', 12.5, OPUS, anchor='end'))
    o.append(text(1118, 448, 'is a new prompt, so it', 12.5, OPUS, anchor='end'))
    o.append(text(1118, 466, 'can spawn subagents too', 12.5, OPUS, anchor='end'))
    o.append(text(900, 782, 'it gets a starting model, and a Haiku judge can move it', 13, SUB))
    o.append(path('M680 828 C 770 880, 1030 880, 1120 828', OPUS, 'v', head=None, kind='dot'))
    for name, colour, x, y in (('Haiku', HAIKU, 680, 828), ('Sonnet', SONNET, 827, 858), ('Opus', OPUS, 973, 858)):
        o.append(circle(x, y, 37, colour, [T(name, 14)]))
    o.append(circle(1120, 828, 37, FABLE, [T('Fable', 14), S('if allowed', 10.5)], dash=True))
    o.append(path('M900 876 L 900 918', OPUS, 'v'))
    o.append(pill(900, 946, 250, 50, OPUS, [T('This agent’s model', 15)], fill='#1c1838'))
    for y, s in ((1016, 'Subagent: its kind sets the start. The judge reads general-purpose tasks only.'),
                 (1044, 'Nested session: never above your chat’s model, effort up to your chat’s.'),
                 (1072, 'A model the call names stays.'),
                 (1100, 'Fable: a subagent only, after /pilot-mode fable on.')):
        o.append(text(900, y, s, 12.5, SUB))
    # then the same effort route as the chat
    o.append(path('M775 946 C 660 946, 600 910, 600 820 L 600 720 C 600 640, 570 592, 449 592', OPUS, 'v'))

    # ---- one finish for both
    o.append(path('M300 973 L 300 1160 C 300 1250, 400 1290, 515 1290', CHAT, 'b', width=3))
    o.append(circle(600, 1290, 76, ENDS, [T('It runs', 17), S('your chat or the agent,'), S('at that effort')], fill=ENDS_FILL, ring=True))
    o.append(text(880, 1294, 'an agent’s results come back to your chat', 13, SUB))
    # next prompt loops back, up the right side
    o.append(path('M600 1373 C 600 1415, 660 1422, 750 1422 L 940 1422 C 1110 1422, 1186 1320, 1186 1100 L 1186 300 '
                  'C 1186 150, 1000 92, 722 92', LINE, 'n', head='dia', kind='dot'))
    o.append(text(840, 1410, 'next prompt', 12.5, SUB))

    # legend, lower left: each sample is drawn like its line in the diagram
    o.append(text(50, 1258, 'Legend', 14, TITLE, 700, anchor='start'))
    for y, s, style in ((1290, 'main flow', {}),
                        (1322, 'work handed out', {'colour': OPUS, 'key': 'v', 'head': 'dot', 'width': 3}),
                        (1354, 'can change the effort', {'colour': CODE, 'key': 'a', 'head': 'open', 'kind': 'dash'}),
                        (1386, 'next prompt', {'head': 'dia', 'kind': 'dot'})):
        o.append(path(f'M50 {y} L 104 {y}', **style))
        o.append(text(120, y + 4, s, 13, SUB, anchor='start'))
    return ''.join(o) + '</svg>\n'


def ladder():
    W, H = 1100, 692
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="{FONT}" '
         f'role="img" aria-label="The Pilot Mode ladder: Haiku at low, medium and high effort; Sonnet, Opus and Fable from low to max">',
         f'<rect width="{W}" height="{H}" rx="18" fill="#0d1020"/>',
         text(550, 42, 'Every prompt gets the lightest route that still does the job', 22, TITLE, 700),
         text(550, 68, 'The taller the column, the more the model costs. Each box is an effort level.', 14, SUB)]
    efforts = ['low', 'medium', 'high', 'extra', 'max']
    cols = [
        ('Haiku', HAIKU, 'quick and mechanical', 390),
        ('Sonnet', SONNET, 'everyday engineering', 270),
        ('Opus', OPUS, 'hard or high-stakes', 210),
        ('Fable', FABLE, 'research-level, long horizon', 150),
    ]
    for i, (name, colour, what, top) in enumerate(cols):
        x, w, bottom = 30 + i * 266, 242, 640
        fable = name == 'Fable'
        dash = ' stroke-dasharray="8 6"' if fable else ''
        o.append(f'<rect x="{x}" y="{top}" width="{w}" height="{bottom - top}" rx="26" fill="#161a30" stroke="{colour}" stroke-width="2"{dash}/>')
        o.append(f'<circle cx="{x + w / 2}" cy="{top}" r="34" fill="#0d1020" stroke="{colour}" stroke-width="2.5"{dash}/>')
        o.append(text(x + w / 2, top + 5, name, 15, colour, 700))
        o.append(text(x + w / 2, top + 58, what, 13.5, '#c3c9ee'))
        shown = efforts[:3] if name == 'Haiku' else efforts
        for j, effort in enumerate(shown):
            # low sits at the bottom, max at the top: effort climbs
            y = bottom - 14 - 44 - j * 52
            o.append(f'<rect x="{x + 14}" y="{y}" width="{w - 28}" height="44" rx="22" fill="{colour}" fill-opacity="0.2" '
                     f'stroke="{colour}" stroke-width="1.8"/>')
            o.append(text(x + w / 2, y + 27, effort, 15, '#c3c9ee', 600))
    o.append(text(550, 670, 'Your chat keeps its own model. Fable stays off until /pilot-mode fable on.', 13, SUB))
    return ''.join(o) + '</svg>\n'


if __name__ == '__main__':
    out = os.path.join(sys.argv[1], 'docs', 'readme')
    for name, body in (('flow.svg', flow()), ('ladder.svg', ladder())):
        io.open(os.path.join(out, name), 'w', encoding='utf-8', newline='\n').write(body)
        print(name, len(body))
