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
    W, H = 1200, 1640
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="{FONT}" '
         f'role="img" aria-label="How Pilot Mode handles a prompt">', markers(),
         f'<rect width="{W}" height="{H}" rx="18" fill="{BG}"/>',
         text(600, 46, 'How Pilot Mode handles a prompt', 27, TITLE, 700),
         text(600, 74, 'Your chat keeps its model the whole way. Other models appear only as subagents.', 14.5, SUB)]
    edges, nodes = [], []
    E, N = edges.append, nodes.append

    # --- judging ---
    N(pill(600, 132, 230, 62, CHAT, [T('Your prompt'), S('typed as usual')]))
    E(path('M500 146 C 400 150, 360 170, 352 208'))
    E(path('M600 163 L 600 206'))
    E(path('M700 146 C 800 150, 840 170, 848 208'))
    N(circle(350, 280, 70, HAIKU, [T('Haiku'), T('judge 1'), S('kind of task,', 11.5), S('how complex', 11.5)]))
    N(circle(600, 276, 66, CODE, [T('Risk floor'), S('code,', 11.5), S('not a model', 11.5)]))
    N(circle(850, 280, 70, HAIKU, [T('Haiku'), T('judge 2'), S('how much effort', 11.5), S('it needs', 11.5)]))
    E(path('M376 346 C 400 405, 450 418, 484 424'))
    E(path('M600 343 L 600 386', CODE, 'a'))
    E(path('M824 346 C 800 405, 750 418, 716 424'))
    N(oval(600, 432, 122, 44, CODE, [T('Code picks the route'), S('never below the risk floor', 11.5)]))
    E(path('M722 420 C 820 372, 930 372, 983 402', LINE, 'n', 'open', 'dash'))
    E(path('M982 458 C 900 488, 800 478, 716 455', LINE, 'n', 'open', 'dash'))
    N(circle(1030, 430, 52, HAIKU, [T('Extra', 14), T('effort call', 14), S('when needed', 11)], dash=True))

    E(path('M600 477 L 600 516', CHAT, 'b', width=3))
    N(oval(600, 570, 150, 52, CHAT, [T('Your chat', 19), S('same model, effort set for this prompt', 12, '#d6dcff')], fill='#2b4a8f'))
    E(path('M450 566 C 380 552, 300 535, 222 545', LINE, 'n', 'open', 'dot'))
    N(circle(165, 550, 52, LINE, [T('The bar', 14), S('effort and', 11), S('tokens', 11)]))
    E(path('M751 574 C 820 590, 890 590, 958 574', FABLE, 'p', 'dot', 'dash'))
    N(circle(1035, 568, 74, FABLE, [T('Fable', 17), T('subagent', 14), S('only after', 11), S('/pilot-mode fable on', 10.5, FABLE)], dash=True, ring=True))
    N(label(854, 606, 'if allowed and needed', FABLE))

    # --- four paths ---
    E(path('M462 591 C 300 620, 130 640, 120 716', CHAT, 'b'))
    E(path('M520 614 C 470 660, 385 660, 385 714', CHAT, 'b'))
    E(path('M680 614 C 710 665, 718 660, 718 712', CHAT, 'b'))
    E(path('M738 591 C 900 640, 1048 650, 1048 712', CHAT, 'b'))
    N(circle(120, 782, 64, SONNET, [T('Chat,', 15), T('no code', 15), S('a question', 11), S('or a note', 11)], ring=True))
    N(circle(385, 782, 66, SONNET, [T('Clear code', 15), T('change', 15), S('the everyday', 11), S('path', 11)], ring=True))
    N(circle(718, 782, 70, CODE, [T('High-risk', 15), T('change', 15), S('security,', 11), S('payments, data', 11)], ring=True))
    N(circle(1048, 782, 70, OPUS, [T('Open-ended', 15), T('work', 15), S('pilot-mode:run', 11)], ring=True))

    # path 1
    E(path('M120 854 C 120 920, 70 930, 92 990'))
    N(pill(120, 1022, 186, 58, SONNET, [T('Answered directly', 14.5), S('no subagents')]))
    E(path('M110 1052 C 90 1250, 200 1500, 468 1538', GOOD, 'g'))

    # path 2
    E(path('M385 855 L 385 884'))
    N(pill(385, 915, 188, 56, SONNET, [T('Your chat edits', 15)]))
    E(path('M385 944 L 385 974'))
    N(pill(385, 1008, 196, 62, SONNET, [T('Run test or build', 15), S('proof before "done"', 11.5)]))
    E(path('M385 1040 L 385 1070'))
    N(circle(385, 1124, 50, CODE, [T('Passed?', 14)]))
    E(path('M335 1130 C 296 1142, 268 1150, 256 1172', CODE, 'a'))
    N(label(308, 1126, 'fail'))
    N(circle(238, 1226, 56, SONNET, [T('Fresh', 14), T('builder', 14), S('max 2', 11)]))
    E(path('M230 1169 C 205 1070, 222 1012, 282 1008', CODE, 'a', 'dia', 'dash'))
    E(path('M385 1175 C 385 1330, 440 1430, 540 1510', GOOD, 'g', width=3))
    N(label(391, 1250, 'yes', GOOD))

    # path 3
    E(path('M718 859 L 718 884'))
    N(pill(718, 915, 186, 56, SONNET, [T('Make the change', 15)]))
    E(path('M718 944 L 718 974'))
    N(pill(718, 1008, 196, 62, SONNET, [T('Checks must pass', 15), S('exit codes decide', 11.5)]))
    E(path('M718 1040 L 718 1064'))
    N(circle(718, 1124, 58, CODE, [T('Critical', 14), T('risk in', 14), T('the diff?', 14)]))
    E(path('M674 1163 C 640 1190, 624 1208, 622 1228', OPUS, 'v', 'dot'))
    E(path('M762 1163 C 796 1190, 812 1208, 814 1228', SONNET, 's', 'dot'))
    N(label(636, 1180, 'yes'))
    N(label(800, 1180, 'no'))
    N(circle(622, 1284, 50, OPUS, [T('Opus', 14), S('reviewer', 11.5)]))
    N(circle(814, 1284, 50, SONNET, [T('Sonnet', 14), S('reviewer', 11.5)]))
    E(path('M640 1332 C 655 1365, 675 1370, 690 1382'))
    E(path('M796 1332 C 780 1365, 762 1370, 746 1382'))
    N(oval(718, 1416, 112, 38, SONNET, [T('Fix what it finds', 14.5), S('blockers and majors', 11)]))
    E(path('M690 1454 C 670 1480, 650 1495, 632 1506', GOOD, 'g'))

    # path 4: the agents snake down
    agents = [(1002, 930, HAIKU, 'Explorer', 'finds files'), (1100, 1020, OPUS, 'Architect', 'plans'),
              (1002, 1110, SONNET, 'Implementer', 'builds'), (1100, 1200, SONNET, 'Verifier', 'runs tests'),
              (1002, 1290, OPUS, 'Reviewer', 'checks diff')]
    E(path('M1030 855 C 1012 866, 1006 874, 1004 882', OPUS, 'v', 'dot'))
    E(path('M1048 927 C 1085 933, 1100 950, 1100 970', LINE, 'n', 'dot'))
    E(path('M1100 1068 C 1100 1090, 1080 1103, 1050 1108', LINE, 'n', 'dot'))
    E(path('M1002 1158 C 1002 1183, 1025 1195, 1050 1198', LINE, 'n', 'dot'))
    E(path('M1100 1248 C 1100 1273, 1080 1285, 1050 1288', LINE, 'n', 'dot'))
    for x, y, colour, name, what in agents:
        model = {HAIKU: 'Haiku', OPUS: 'Opus', SONNET: 'Sonnet'}[colour]
        N(circle(x, y, 46, colour, [T(name, 13), S(what, 10.5), S(model, 10.5, colour)]))
    E(path('M990 1335 C 940 1460, 800 1540, 734 1552', GOOD, 'g'))

    N(pill(600, 1545, 260, 68, GOOD, [T('Done, with proof', 18), S('the bar shows what ran and the tokens used', 11)]))

    # legend
    y = 1612
    keys = [(60, 'solid', 'tri', 'the next step', LINE, 'n'), (300, 'dot', 'dot', 'a subagent takes over', LINE, 'n'),
            (590, 'dash', 'open', 'only sometimes', LINE, 'n'), (840, 'dash', 'dia', 'try again', CODE, 'a'),
            (1030, 'dot', 'open', 'shown to you', LINE, 'n')]
    for x, kind, head, words, colour, key in keys:
        E(path(f'M{x} {y} L {x + 62} {y}', colour, key, head, kind))
        N(text(x + 76, y + 4, words, 12.5, SUB, anchor='start'))

    return ''.join(o + edges + nodes) + '</svg>\n'


def ladder():
    W, H = 1100, 660
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="{FONT}" '
         f'role="img" aria-label="The Pilot Mode ladder: Haiku, Sonnet, Opus and Fable, each at low, medium, high, xhigh and max effort">',
         f'<rect width="{W}" height="{H}" rx="18" fill="#0d1020"/>',
         text(550, 42, 'Every prompt gets the cheapest route that is still adequate', 22, TITLE, 700),
         text(550, 68, 'Four models, five efforts each. T0 to T4 mark the usual stops.', 14, SUB)]
    efforts = ['low', 'medium', 'high', 'xhigh', 'max']
    cols = [
        ('Haiku', HAIKU, 'quick and mechanical', '$0.10 / $0.50', 170, {'low': ('T0', '"yes", a quick fact')}),
        ('Sonnet', SONNET, 'everyday engineering', '$2 / $10', 145, {'medium': ('T1', 'a small, clear edit'), 'high': ('T2', 'a feature, a few files')}),
        ('Opus', OPUS, 'hard or high-stakes', '$4 / $20', 120, {'high': ('T3', 'security, migrations'), 'max': ('T4', 'an attempt failed')}),
        ('Fable', FABLE, 'research-level, long horizon', '$8 / $40', 95, {}),
    ]
    for i, (name, colour, what, price, top, stops) in enumerate(cols):
        x, w, bottom = 30 + i * 266, 242, 610
        fable = name == 'Fable'
        dash = ' stroke-dasharray="8 6"' if fable else ''
        o.append(f'<rect x="{x}" y="{top}" width="{w}" height="{bottom - top}" rx="26" fill="#161a30" stroke="{colour}" stroke-width="2"{dash}/>')
        o.append(f'<circle cx="{x + w / 2}" cy="{top}" r="34" fill="#0d1020" stroke="{colour}" stroke-width="2.5"{dash}/>')
        o.append(text(x + w / 2, top + 5, name, 15, colour, 700))
        o.append(text(x + w / 2, top + 58, what, 13.5, '#c3c9ee'))
        o.append(text(x + w / 2, top + 78, price + ' per MTok', 12, SUB))
        for j, effort in enumerate(efforts):
            # low sits at the bottom, max at the top: effort climbs
            y = bottom - 14 - (j + 1) * 54
            stop = stops.get(effort)
            fill = colour if stop else '#0f1326'
            opacity = 0.22 if stop else 1
            o.append(f'<rect x="{x + 14}" y="{y}" width="{w - 28}" height="46" rx="23" fill="{fill}" fill-opacity="{opacity}" '
                     f'stroke="{colour}" stroke-opacity="{1 if stop else 0.45}" stroke-width="{2 if stop else 1.3}"/>')
            if stop:
                o.append(f'<circle cx="{x + 39}" cy="{y + 23}" r="17" fill="{colour}"/>')
                o.append(text(x + 39, y + 28, stop[0], 13, '#0d1020', 800))
                o.append(text(x + 66, y + 20, effort, 15, TITLE, 700, 'start'))
                o.append(text(x + 66, y + 37, stop[1], 11.5, '#c3c9ee', 400, 'start'))
            else:
                o.append(text(x + w / 2, y + 28, effort, 15, '#c3c9ee', 600))
    o.append(text(550, 640, 'In your chat the ladder sets the effort; its model steps apply to subagents. Fable stays off until /pilot-mode fable on.', 13, SUB))
    return ''.join(o) + '</svg>\n'


if __name__ == '__main__':
    out = os.path.join(sys.argv[1], 'docs', 'readme')
    for name, body in (('flow.svg', flow()), ('ladder.svg', ladder())):
        io.open(os.path.join(out, name), 'w', encoding='utf-8', newline='\n').write(body)
        print(name, len(body))
