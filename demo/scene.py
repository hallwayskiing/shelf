"""The story of the video. One product of the handmade scenes goes through Shelf.

Everything that is said about the lunch boxes comes from handmade/lunch-box.json and from the recorded run in results/loop.md.
The numbers at the end come from results/recovery.md and results/second-buyer.md.
"""
from kit import *

SECONDS = 46
# The wall has the color that the floor gets in the light, so that no edge is seen between them.
FLOOR, WALL = '#EEF1F5', '#E8EAEE'
# Where things happen, from left to right.
SHELF, PAGE, GATES, CHART = 0, 14, 26, 60

# Brand, price, color of the box.
BOXES = [
    ('Merry Munch', '$16.90', '#F4A7B9'), ('Snackadoo', '$23.90', '#A7D08C'), ('Pipkin', '$19.90', BLUE), ('Tumblewood', '$26.50', '#F2B880'),
    ('Orla', '$29.90', '#C5CCD3'), ('Woodlet', '$21.50', '#D9B98A'), ('Bramley', '$27.90', '#8CCFC0'), ('Kiddo Pack', '$24.90', '#CDB5E8'),
]


def lunch_box(brand, color, at, parent=None):
    box = group(at, parent)
    block((1.15, 0.7, 0.5), (0, 0, 0.25), color, box, 0.1)
    block((1.2, 0.75, 0.2), (0, 0, 0.6), PAPER, box, 0.08)
    for side in (-1, 1):
        block((0.16, 0.06, 0.24), (side * 0.36, -0.38, 0.52), color, box, 0.03)
    text(brand, 0.16, (0, -0.37, 0.22), INK if brand != 'Pipkin' else PAPER, box, bold=True)
    return box


def place_of(brand):
    """Where the box stands, and the point in front of it."""
    i = [b[0] for b in BOXES].index(brand)
    x, z = SHELF + (i % 4 - 1.5) * 1.75, 2.55 if i < 4 else 0.95
    return (x, 0, z), (x, -1.7, z + 0.35)


def taken_from_shelf(brand, color, second, to, until):
    """Another box of the same kind, which leaves its place at the given time."""
    (x, y, z), _ = place_of(brand)
    # A little in front, because two boxes in the same place cannot be drawn.
    box = lunch_box(brand, color, (x, y - 0.1, z))
    show(box, second, until)
    move(box, second, to, 0.7)
    return box


def build_shelf():
    for z in (0.85, 2.45):
        block((7.4, 1.1, 0.1), (SHELF, 0, z), '#D8B892', round_by=0.03)
    for side in (-1, 1):
        block((0.12, 1.1, 3.5), (SHELF + side * 3.7, 0, 1.75), '#C9A67E', round_by=0.03)
    for brand, price, color in BOXES:
        at, _ = place_of(brand)
        lunch_box(brand, color, at)
        card([price], (at[0], -0.6, at[2] - 0.12), 0.75, size=0.13)


def first_visit():
    """What the customers who were watched did: look at three boxes and buy the Tumblewood."""
    buyer = robot('Buyer agent', ORANGE, (-4.7, -1.9, 1.5))
    stops = [
        ('Merry Munch', 6.0, 'Hand wash only', RED), ('Pipkin', 8.3, 'Dishwasher? It does not say', RED),
        ('Tumblewood', 10.6, 'Box and lid: dishwasher', GREEN),
    ]
    for brand, second, finding, color in stops:
        _, (x, y, z) = place_of(brand)
        move(buyer, second, (x, y, z - 1.5), 0.7)
        appear(card([finding], (x, -1.0, 3.62), 2.9 if len(finding) > 15 else 1.8, color, PAPER, 0.17), second + 0.8, until=second + 2.2)
    bought = taken_from_shelf('Tumblewood', '#F2B880', 12.9, (place_of('Tumblewood')[0][0], -2.0, 0.55), 15.6)
    move(bought, 13.8, (7.6, -2.0, 0.55), 0.9)
    move(buyer, 13.8, (7.6, -1.9, place_of('Tumblewood')[1][2] - 1.5), 0.9)
    show(buyer, until=15.6)


def repair():
    """Diagnosis, question to the merchant and the new text on the page."""
    page = group((PAGE, 0, 2.2))
    page.scale = (0.9, 0.9, 0.9)
    block((5.4, 0.12, 4.1), (0, 0, 0), PAPER, page, 0.05)
    left = -2.45
    lunch_box('Pipkin', BLUE, (1.85, -0.25, 1.0), page).scale = (0.75, 0.4, 0.75)
    text('Pipkin Kids Bento Lunch Box', 0.25, (left, -0.08, 1.65), INK, page, 'LEFT', bold=True)
    text('5 Compartments, Leakproof, Blue', 0.19, (left, -0.08, 1.3), INK, page, 'LEFT')
    text('$19.90     4.7 of 5, 3,120 ratings', 0.17, (left, -0.08, 0.95), '#52606D', page, 'LEFT')
    features = ['Five compartments keep snacks, fruit and sandwiches apart.', 'The silicone seal keeps yogurt and dips in their place.',
                'Latches that small hands can open.', 'Free of BPA and phthalates.']
    for i, feature in enumerate(features):
        ball((0.07, 0.03, 0.07), (left + 0.05, -0.08, 0.42 - i * 0.36), GREY, page, glow=True)
        text(feature, 0.165, (left + 0.22, -0.08, 0.42 - i * 0.36), INK, page, 'LEFT')

    gap = group((0, -0.1, -1.45), page)
    block((5.0, 0.05, 0.62), (0, 0, 0), '#F6C6C9', gap, 0.02)
    text('Dishwasher safe?   Not stated', 0.21, (0, -0.05, 0), RED, gap, bold=True)
    appear(gap, 18.3, until=27.9)
    answer = group((0, -0.1, -1.45), page)
    block((5.0, 0.05, 0.72), (0, 0, 0), '#BFE6CF', answer, 0.02)
    text('The whole box, including the lid and the seal,', 0.175, (0, -0.05, 0.14), '#1B7A4B', answer, bold=True)
    text('is dishwasher safe on the top rack.', 0.175, (0, -0.05, -0.14), '#1B7A4B', answer, bold=True)
    appear(answer, 27.9)

    diagnosis = robot('Diagnosis agent', PURPLE, (PAGE - 3.7, -1.0, 2.9))
    scan = block((4.9, 0.04, 0.08), (PAGE, -0.3, 3.95), PURPLE, round_by=0.02, glow=True)
    appear(scan, 16.4, until=18.3)
    move(scan, 16.7, (PAGE, -0.3, 0.9), 1.5)
    move(diagnosis, 16.7, (PAGE - 3.7, -1.0, 1.75), 1.5)

    merchant = robot('Merchant', YELLOW, (PAGE + 4.0, -1.0, 1.75))
    appear(merchant, 20.2, until=26.3)
    question = card(['Is it', 'dishwasher safe?'], (PAGE - 3.3, -1.6, 3.0), 2.2, PURPLE, PAPER, 0.19)
    appear(question, 20.6, until=23.9)
    move(question, 21.6, (PAGE + 4.0, -1.6, 3.0), 1.1)
    reply = card(['Yes. The whole box, with lid', 'and seal, on the top rack.'], (PAGE + 3.2, -1.6, 3.0), 3.1, YELLOW, INK, 0.19)
    appear(reply, 23.9, until=27.9)
    move(reply, 26.9, (PAGE, -1.0, 1.0), 0.9)

    appear(robot('Rewriting agent', GREEN, (PAGE + 4.0, -1.0, 1.75)), 26.3)


def fact_check():
    """The new page goes through three gates."""
    # Name, place, and when the page is through.
    gates = [('Rules', 0, 31.9), ('Decisions API', 3.6, 32.75), ('Verification agent', 7.2, 33.6)]
    page = group((GATES - 2.0, 0, 1.55))
    block((1.5, 0.1, 1.9), (0, 0, 0), PAPER, page, 0.05)
    lunch_box('Pipkin', BLUE, (0, -0.2, 0.25), page).scale = (0.75, 0.35, 0.75)
    for i in range(3):
        block((1.15, 0.03, 0.07), (0, -0.07, 0.05 - i * 0.2), '#CBD2D9', page, 0.01)
    block((1.25, 0.03, 0.17), (0, -0.07, -0.65), GREEN, page, 0.01, glow=True)
    for name, x, passed_at in gates:
        at = GATES + x
        for color, second, until in ((GREY, 0, passed_at), (GREEN, passed_at, None)):
            gate = group((at, 0, 0))
            for side in (-1, 1):
                block((0.22, 0.5, 3.1), (side * 1.15, 0.5, 1.55), color, gate, 0.08)
            block((2.52, 0.5, 0.22), (0, 0.5, 3.1), color, gate, 0.08)
            show(gate, second, until)
        text(name, 0.26, (at, 0.2, 3.55), INK, bold=True)
    move(page, 30.9, (GATES + 8.6, 0, 1.55), 3.6)


def second_visit():
    """Three other customers in front of the same shelf, with the new page."""
    note = card(['Dishwasher safe'], (place_of('Pipkin')[0][0], -1.0, 3.62), 1.9, GREEN, PAPER, 0.17)
    show(note, 35.0, 40.0)
    for i, x in enumerate((-2.6, 0, 2.6)):
        buyer = robot('', ORANGE, (x - 9, -3.0, 1.2))
        show(buyer, 35.0, 40.2)
        move(buyer, 35.0 + i * 0.25, (x - 0.3, -3.0, 1.2), 0.9)
        taken_from_shelf('Pipkin', BLUE, 36.9 + i * 0.6, (x + 0.75, -3.1, 0.3), 40.2)


def chart():
    """Real product pages that the agents rewrote."""
    text('Real product pages rewritten by the agents', 0.34, (CHART, 0, 3.9), INK, bold=True)
    text('How often simulated buyers chose the product', 0.22, (CHART, 0, 3.5), '#52606D')
    bars = [(-2.9, 7.7, GREY), (-1.5, 38.5, BLUE), (1.5, 15.4, GREY), (2.9, 34.6, BLUE)]
    for i, (x, value, color) in enumerate(bars):
        height = value * 0.068
        bar = group((CHART + x, 0, 0))
        block((1.05, 0.8, height), (0, 0, height / 2), color, bar, 0.06)
        grow(bar, 40.6 + i * 0.35)
        appear(text(f'{value}%', 0.32, (CHART + x, -0.45, height + 0.27), INK, bold=True), 41.5 + i * 0.35)
        appear(text('before' if i % 2 == 0 else 'after', 0.2, (CHART + x, -0.45, 0.24), PAPER, bold=True), 41.3 + i * 0.35)
    for x, name in ((-2.2, 'Gemini buyer'), (2.2, 'DeepSeek buyer')):
        text(name, 0.25, (CHART + x, -2.4, 0.14), INK, bold=True)


CAPTIONS = [
    (0, 5.8, 'More and more shopping is done by AI agents.', 'This one needs a lunch box for parents who wash everything in the dishwasher.'),
    (5.8, 12.8, 'It compares what the product pages say.', 'The blue box is dishwasher safe, but its page does not say so.'),
    (12.8, 15.6, 'It buys another one.', 'With the old page, 0 of 3 customers chose the blue box.'),
    (15.6, 20.0, 'Shelf finds out why.', 'The diagnosis agent reads the page and the visits: something is not stated.'),
    (20.0, 26.0, 'It asks the merchant instead of guessing.', 'New facts come only from the merchant.'),
    (26.0, 30.0, 'The rewriting agent puts the answer on the page.', ''),
    (30.0, 34.96, 'Every new statement is checked, the cheapest way first.', 'Here nothing was rejected.'),
    (34.96, 37.3, 'Three other customers shop with the new page.', 'Everything else stays the same.'),
    (37.3, 40.0, '3 of 3 choose the blue box.', 'With the old page it was 0 of 3.'),
    (40.0, SECONDS + 1, 'github.com/hallwayskiing/shelf', '26 of 175 pages, each with one attribute deleted. All 175: Gemini 21.7% to 26.3%, DeepSeek 22.9% to 25.7%.'),
]


def titles(camera):
    logo = text('Shelf', 0.13, (0, 0, 0), INK, bold=True)
    camera.fix(logo, -0.9, 0.87)
    note = text('Handmade example, simulated buyers', 0.055, (0, 0, 0), '#52606D', align='RIGHT')
    camera.fix(note, 0.95, 0.88)
    show(note, 0, 40.0)
    panel = block((3.64, 0.36, 0.01), (0, 0, 0), PAPER, round_by=0, glow=True)
    camera.fix(panel, 0, -0.823, 5.02)
    for start, end, line, detail in CAPTIONS:
        for body, size, y, color in ((line, 0.105, -0.755 if detail else -0.82, INK), (detail, 0.066, -0.9, '#52606D')):
            if body:
                part = text(body, size, (0, 0, 0), color, bold=size > 0.1)
                camera.fix(part, 0, y)
                show(part, start, end)


def direct(camera):
    camera.go(5.0, (0, -14.8, 2.9), (0, 0, 1.4), 1.0)
    camera.go(15.3, (PAGE, -14.5, 2.9), (PAGE, 0, 1.45), 1.3)
    camera.go(19.7, (PAGE + 0.15, -15.5, 2.9), (PAGE + 0.15, 0, 1.4), 1.0)
    camera.go(29.5, (GATES + 3.6, -16.8, 2.9), (GATES + 3.6, 0, 1.45), 1.3)
    camera.cut(35.0, (0, -14.8, 2.9), (0, 0, 1.4))
    camera.cut(40.0, (CHART, -14.8, 2.6), (CHART, 0, 1.45))


def build():
    scene = set_stage(FLOOR, WALL)
    build_shelf()
    first_visit()
    repair()
    fact_check()
    second_visit()
    chart()
    camera = Camera((-1.2, -16.0, 3.2), (-0.6, 0, 1.4))
    titles(camera)
    direct(camera)
    scene.frame_start, scene.frame_end = 1, SECONDS * FPS
    return scene
