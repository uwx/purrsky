"""Draw the second Ceesky sticker sheet. Run with Python and Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

OUTPUT = Path(__file__).resolve().parents[2] / "public/ceesky-stickers/v1"
INK = "#302341"
CREAM = "#fff2d4"


def points(path):
    return [tuple(map(int, point.split(","))) for point in path.split()]


class Sprite:
    def __init__(self):
        self.image = Image.new("RGBA", (80, 72))
        self.pen = ImageDraw.Draw(self.image)

    def shape(self, path, fill, outline=INK):
        self.pen.polygon(points(path), fill=fill, outline=outline)

    def oval(self, box, fill, outline=INK):
        self.pen.ellipse(box, fill=fill, outline=outline)

    def line(self, path, color=INK, width=2):
        self.pen.line(points(path), fill=color, width=width, joint="curve")

    def glint(self, x, y, radius, color):
        self.pen.polygon([(x,y-radius),(x+1,y-1),(x+radius,y),(x+1,y+1),
                          (x,y+radius),(x-1,y+1),(x-radius,y),(x-1,y-1)], fill=color)

    def save(self, name):
        # The pale cut edge and aubergine shadow stay readable on a patterned post.
        alpha = self.image.getchannel("A").filter(ImageFilter.MaxFilter(3))
        edge = Image.new("RGBA", self.image.size, "#fff5de")
        edge.putalpha(alpha)
        shadow = Image.new("RGBA", self.image.size, "#49334f")
        shadow.putalpha(alpha)
        tile = Image.new("RGBA", self.image.size)
        tile.alpha_composite(shadow, (1, 2))
        tile.alpha_composite(edge)
        tile.alpha_composite(self.image)
        tile.resize((320, 288), Image.Resampling.NEAREST).save(OUTPUT / f"{name}.png", optimize=True)


def possum(s):
    s.line("31,45 19,48 11,46 7,41 7,35 10,31 15,30 19,33 18,36", INK, 5)
    s.line("31,45 19,48 11,45 8,41 8,35 11,32 15,31 18,33 18,36", "#f5a2af", 3)
    s.shape("20,43 24,33 33,28 42,28 53,32 58,42 53,49 39,52 26,50", "#978ca6")
    s.line("26,36 32,32 40,31", "#d6cdd5", 3)
    s.shape("28,46 31,48 30,55 25,56 23,54 27,52", "#f1a4b0")
    s.shape("48,46 52,45 54,51 58,53 55,55 49,53", "#f1a4b0")
    s.oval((44,24,54,35), "#705873")
    s.oval((47,26,52,32), "#efa8b3", None)
    s.shape("46,33 54,31 62,34 69,40 73,41 69,45 56,47 48,44 51,40", "#eee1d5")
    s.oval((60,36,64,40), INK)
    s.oval((69,40,74,44), "#ff929e")
    s.line("34,36 36,34", "#756985")
    s.line("38,40 41,38", "#756985")


def frog(s):
    s.oval((11,44,66,58), "#349e82")
    s.shape("48,48 70,43 60,52 47,53", "#74ce86", None)
    s.oval((22,28,58,52), "#86c75e")
    for x in (24,46):
        s.oval((x,19,x+12,34), "#92d767")
        s.oval((x+4,21,x+10,29), CREAM)
        s.line(f"{x+8},23 {x+8},27", INK)
    s.oval((30,36,51,51), "#d1e991", None)
    s.line("27,34 33,37 47,37 54,33", INK, 1)
    s.line("26,42 24,49 18,51 29,52", "#4c8761", 3)
    s.line("52,42 57,48 64,50 53,51", "#4c8761", 3)
    s.oval((55,11,59,15), "#a9edef")
    s.oval((63,16,69,22), "#afe5ed")
    s.glint(15,34,3, "#c7f6d9")


def jelly(s):
    for x, length in [(23,53),(31,61),(40,55),(48,62),(55,53)]:
        trail = f"{x},34 {x+2},41 {x+1},46 {x-3},50 {x-3},{length-2} {x},{length}"
        s.line(trail, "#77598f", 4)
        s.line(trail, "#e9a7dd", 2)
    s.shape("16,34 18,25 23,18 31,13 41,11 49,13 57,19 62,27 64,35 61,39 55,37 51,40 45,37 39,40 33,37 27,39 22,36 18,38", "#ada6e8")
    s.shape("20,30 24,21 34,16 44,15 35,19 31,25 29,31", "#d8eeee", None)
    s.line("21,34 30,31 47,30 59,33", "#896caa", 2)
    s.glint(51,22,4, CREAM)
    s.oval((65,13,71,19), "#b4e9e5")
    s.oval((9,43,13,47), "#c2eae9")


def pigeon(s):
    s.line("32,50 33,55 27,58 35,56 38,58", "#b45d6b", 3)
    s.line("45,49 47,54 42,57 49,55 52,57", "#b45d6b", 3)
    s.shape("8,43 24,39 35,31 43,29 45,21 50,15 57,14 63,18 64,24 70,27 63,29 61,40 54,48 42,52 29,50 12,51 17,47", "#a2adbd")
    s.shape("44,24 48,18 55,16 61,18 63,24 59,30 51,32 44,29", "#748498", None)
    s.shape("44,28 50,31 60,28 58,34 52,38 43,35", "#57afaa", None)
    s.line("48,35 53,36 57,33", "#b388bc", 3)
    s.shape("16,45 30,37 43,33 51,35 47,40 36,44 21,48", "#738499")
    s.line("35,36 39,40", INK, 3)
    s.line("29,39 33,43", INK, 3)
    s.oval((55,19,60,24), "#ffc667")
    s.oval((57,21,59,23), INK, None)
    s.shape("63,24 71,27 62,28", "#d9af90")


def moth(s):
    for flip in (False, True):
        def wing(path, color, outline=INK):
            coords = [(80-x if flip else x,y) for x,y in points(path)]
            s.pen.polygon(coords, fill=color, outline=outline)
        wing("39,30 29,22 10,14 7,16 11,29 16,36 28,41 36,40", "#9be1ae")
        wing("37,37 25,36 14,40 17,46 25,48 20,58 24,58 34,50 39,42", "#a5cb8c")
        wing("11,17 29,24 37,31 22,27", "#d0f2b4", None)
        wing("10,21 22,29 31,30 20,31", "#b198ad", None)
        for x,y,r in [(26,32,3),(26,42,2)]:
            cx=80-x if flip else x
            s.oval((cx-r,y-r,cx+r,y+r), "#f3d289", "#655578")
        s.line("40,25 45,18 49,16" if flip else "40,25 35,18 31,16", INK, 2)
    s.oval((36,25,43,46), "#d9a67a")
    s.oval((36,24,43,30), "#f7d79b")


def shrimp(s):
    s.line("54,30 60,20 68,14 73,14", "#c9706f", 2)
    s.line("55,31 65,24 72,25", "#f3a189", 2)
    s.shape("55,26 62,29 65,33 72,33 62,39 52,40 45,36 36,35 30,39 31,44 38,48 44,48 49,46 49,54 41,58 28,55 20,48 18,39 22,28 32,21 42,20", "#f08a73")
    s.shape("44,49 46,42 50,39 52,47 58,44 55,52 50,55 45,54", "#ffb38e")
    for path in ("25,27 31,34","34,23 37,32","44,23 44,32","21,37 29,39","22,47 29,45","29,52 33,48"):
        s.line(path, "#aa5869", 2)
    s.line("27,27 34,23 40,23", "#ffe1a3", 2)
    s.oval((56,28,60,32), INK)
    s.line("55,38 58,43 62,44", "#c9706f")
    s.line("50,38 52,44 56,46", "#c9706f")


def boxcat(s):
    s.shape("13,34 33,27 62,32 69,37 51,45 24,42", "#986344")
    s.shape("24,36 24,14 34,21 45,20 55,13 58,34 52,42 32,42", "#e9a660")
    s.shape("26,18 28,25 32,23", "#d88786", None)
    s.shape("48,22 54,17 54,25", "#d88786", None)
    s.line("32,30 36,29", INK); s.line("46,29 50,30", INK)
    s.line("38,33 41,35 44,32", "#74464e", 2)
    s.shape("14,36 40,41 63,35 62,53 40,61 17,54", "#be8756")
    s.shape("40,41 63,35 62,53 40,61", "#a56f53")
    s.shape("14,36 40,41 34,47 8,40", "#efc48a")
    s.shape("40,41 63,35 71,39 47,47", "#dfb77e")
    s.line("22,49 30,51", "#f5d7a6", 2)
    s.oval((27,35,33,40), "#f8c981"); s.oval((47,35,53,40), "#f8c981")

def kickflip(s):
    s.line("13,29 23,25 33,25", "#94dace", 2)
    s.line("9,35 20,32", "#75bec6", 2)
    for x,y in [(29,46),(56,35)]:
        s.line(f"{x-4},{y-5} {x},{y}", "#554460", 4)
        s.oval((x-4,y-3,x+3,y+4), "#ebb564")
        s.oval((x-1,y,x+1,y+2), "#694b60", None)
    s.shape("12,42 15,37 21,38 48,27 57,20 63,19 67,22 64,28 58,33 27,47 19,49 14,47", "#ba649f")
    s.shape("14,39 20,38 49,26 57,19 63,18 67,21 60,27 29,41 20,45 15,44", "#ed94ac")
    s.shape("28,38 38,32 39,35 51,28 44,36 41,34 33,40", "#ffdf79", None)
    s.line("20,53 28,56 41,54 47,50", "#7b98c3", 2)
    s.glint(65,40,4, "#ffe6a7")


def highfive(s):
    s.shape("29,58 27,48 21,40 15,32 16,29 19,28 30,37 24,17 26,14 29,15 35,31 32,12 35,9 38,11 41,30 42,12 45,11 48,14 47,31 52,18 55,17 57,21 53,40 49,47 46,51 46,57", "#f7ad78")
    s.shape("31,48 38,50 46,45 49,39 53,36 51,44 46,51 45,55 33,56", "#de835e", None)
    s.line("29,36 34,37 38,42", "#b5695c")
    s.line("40,35 46,34", "#ce8066", 1)
    s.shape("27,53 47,49 51,57 30,63", "#82bfcd")
    s.line("31,57 46,53", "#c0efdd")
    s.line("10,20 17,24", "#f5c85f", 3)
    s.line("60,11 55,15", "#f5c85f", 2)
    s.glint(65,28,5,"#ffe189")


def micdrop(s):
    s.line("17,59 24,61 32,59 33,54 28,50", "#9b91b2", 2)
    s.shape("22,47 46,29 53,36 28,53 25,53", "#605771")
    s.shape("24,47 45,31 47,33 26,50", "#a6a3b6", None)
    s.line("32,45 36,42", "#30334b", 2)
    s.oval((42,16,65,39), "#9fa4b6")
    for path in ("47,20 58,32","52,18 62,28","45,25 54,35","47,30 57,20","52,34 62,24"):
        s.line(path, "#69708a", 1)
    s.line("44,28 55,38", INK, 3)
    s.glint(59,20,3, CREAM)
    s.line("29,13 33,22", "#e89cc0"); s.line("37,10 39,18", "#c6b4e7")
    s.line("42,57 46,51 48,56 54,51", "#efa657", 2)


def yoyo(s):
    s.line("45,9 49,10 49,13 44,15 36,14 26,19 23,26 26,30 32,31 40,29 47,29 51,36", "#fad69e", 2)
    s.oval((36,29,65,57), "#aa4f83")
    s.oval((29,31,57,60), "#ea7295")
    s.oval((33,35,54,56), "#ef9f9d")
    s.oval((37,39,51,53), "#ac507e")
    s.oval((40,42,47,49), "#ffd57c")
    s.line("32,42 35,37 39,35", CREAM, 2)
    s.line("15,41 17,48 22,53", "#91d8cc", 2)
    s.glint(65,26,4, "#ffd786")


def airmail(s):
    s.line("7,51 16,54 24,53 28,49", "#94cfc9", 2)
    s.line("34,50 36,54 31,58 27,57 27,55", "#94cfc9", 2)
    s.shape("12,33 68,12 52,50 39,42 31,50 28,39", "#e6e8ed")
    s.shape("28,39 68,12 34,41 31,50", "#a5bad7")
    s.shape("34,41 68,12 52,50", "#f9f4e3")
    s.line("17,33 55,19", "#fffaf3", 2)
    for x,y in [(41,41),(46,43)]:
        s.line(f"{x},{y} {x+3},{y-3}", "#d78282", 2)
    s.glint(60,47,3,"#adcfef")


def sleepycrt(s):
    s.shape("31,47 48,47 50,55 57,57 56,60 24,60 23,57 31,54", "#a5a5b5")
    s.shape("12,17 53,13 65,19 65,45 58,51 13,49 11,45", "#cdc5c1")
    s.shape("55,16 65,19 65,45 58,51 56,45", "#968e9d")
    s.shape("17,21 51,18 52,39 48,43 17,42 16,38", "#324f59")
    s.shape("20,24 48,21 48,37 43,40 20,38", "#478073", None)
    s.line("22,30 25,32 28,29", "#b2edb5")
    s.line("36,29 39,31 42,28", "#b2edb5")
    s.line("31,35 33,35", "#c2edb6")
    s.line("17,46 26,46", "#8b8796")
    s.oval((48,44,51,47), "#b6eb8f")
    s.line("59,26 62,24", "#736e81"); s.line("59,31 62,29", "#736e81")
    s.line("61,11 68,10 62,16 69,15", "#e5d4fb", 2)


def dialup(s):
    s.line("15,39 8,34 8,28 11,24 19,24 22,21 22,16", "#a795c0", 3)
    s.shape("13,37 28,24 65,25 70,30 65,45 50,52 14,47", "#b9c3c1")
    s.shape("14,37 51,40 69,29 64,43 50,50 14,46", "#677e8c")
    s.shape("17,38 50,41 49,47 18,44", "#354352")
    for i,color in enumerate(["#90ea9f","#a2e996","#ffcd73","#f28c81"]):
        x=22+6*i
        s.line(f"{x},42 {x+2},42",color,2)
    for i in range(4):
        x=32+4*i
        s.line(f"{x},28 {x-5},32", "#849798", 1)
    s.line("49,17 52,15 55,18 58,10 61,15 66,14", "#89e5bc", 2)
    s.glint(67,47,3,"#bccce9")


def hourglass(s):
    s.shape("22,15 58,15 56,23 51,31 44,36 49,40 55,47 57,57 23,57 25,47 32,40 37,36 29,29 25,23", "#b9dce4")
    s.shape("27,20 53,20 50,27 40,34 30,27", "#dcf2ea", None)
    s.shape("29,25 50,25 47,29 40,34 34,30", "#eaa451", None)
    s.line("40,34 40,47", "#f2b85e", 2)
    s.shape("25,54 34,50 40,45 43,46 53,54", "#f3bb66", None)
    s.line("27,49 30,44", "#fffdf3", 2)
    s.shape("19,12 59,12 61,16 59,19 21,19 18,16", "#99667f")
    s.shape("21,55 58,55 61,59 60,61 19,61 18,59", "#9d6985")
    s.line("22,14 55,14", "#eca69d", 2)
    s.line("24,57 55,57", "#e5a29e", 2)


def zipfile(s):
    s.shape("15,20 32,17 37,21 58,18 61,22 62,48 18,56", "#dea052")
    s.shape("17,29 65,22 60,51 17,58", "#f6c968")
    s.line("20,31 58,25", "#fff1a6", 2)
    s.shape("37,27 45,25 42,49 35,50", "#6e6373")
    for y in range(29,46,4):
        x=39-(y-29)//8
        s.line(f"{x},{y} {x+3},{y}", "#d1d2c7", 2)
    s.shape("36,41 43,40 44,45 39,53 35,52 34,49", "#b0bec3")
    s.oval((36,45,40,50), "#775e61")
    s.glint(59,17,4,"#ffed9e")


def trackball(s):
    s.line("43,23 43,17 49,12 59,12 64,8", "#aca0bf", 3)
    s.shape("27,25 37,20 49,22 55,27 61,42 60,49 53,55 33,61 22,58 18,52 18,45", "#a998b1")
    s.shape("27,25 37,21 47,23 53,28 57,40 55,47 45,51 30,55 22,51 21,45", "#ded7ce")
    s.shape("23,42 31,30 37,27 33,38 27,46", "#a09eb0")
    s.oval((33,27,54,47), "#7c406b")
    s.oval((34,26,52,44), "#dc698c")
    s.oval((36,27,47,36), "#f9a3a7", None)
    s.oval((38,28,43,31), CREAM, None)
    s.line("32,52 41,49", "#f5ece2", 2)
    s.glint(61,26,3, "#e3c7f6")


def popup(s):
    s.shape("13,15 58,15 58,46 13,46", "#aaa2bf")
    s.shape("14,16 57,16 57,22 14,22", "#a892d0")
    s.shape("20,23 68,23 68,55 20,55", "#c7c7cf")
    s.shape("22,25 66,25 66,31 22,31", "#6661a6", None)
    s.line("23,24 66,24", "#e3dfec", 1)
    s.line("25,28 42,28", "#e1def0", 1)
    s.shape("59,26 64,26 64,30 59,30", "#e8dadd")
    s.shape("31,34 36,34 40,38 40,43 36,47 31,47 27,43 27,38", "#e77982")
    s.line("31,38 36,43", CREAM, 2); s.line("36,38 31,43", CREAM, 2)
    s.line("45,38 60,38", "#81788b"); s.line("45,42 54,42", "#a49bad")
    s.shape("48,47 62,47 62,51 48,51", "#e1dce1")
    s.glint(12,52,4,"#c4b3eb")


def potion(s):
    s.shape("33,16 49,16 48,28 52,34 60,41 62,48 59,55 53,59 27,59 20,54 18,46 21,39 32,30", "#b9dcdb")
    s.shape("23,41 29,39 36,41 43,43 50,40 55,40 59,46 58,52 51,56 29,56 22,52 21,46", "#976bd0")
    s.oval((29,46,34,51), "#d0b0ed", None); s.oval((47,47,50,50), "#ebcafa", None)
    s.line("24,40 27,36 32,33", "#f6fff0", 3)
    s.shape("31,18 51,18 51,22 31,22", "#a6cbcb")
    s.shape("33,11 48,11 47,17 34,17", "#bd885d")
    s.line("36,12 44,12", "#e7ba85", 2)
    s.line("44,23 48,27 56,28", "#da9971", 2)
    s.glint(62,30,5,"#e4c0f5")


def lavalamp(s):
    s.shape("33,12 46,12 51,25 55,43 51,48 47,51 50,58 54,61 53,63 26,63 25,61 30,57 32,50 26,44 28,31", "#a0adb9")
    s.shape("33,19 46,19 51,32 53,43 48,48 32,48 27,43 29,30", "#6f659d")
    s.oval((35,21,43,28), "#ff9e82", None)
    s.oval((39,29,46,37), "#ef81a0", None)
    s.shape("28,41 31,39 34,41 37,42 39,40 40,36 43,35 46,37 46,41 50,42 51,44 47,47 33,47", "#fb9b86", None)
    s.line("32,25 30,34", "#dfe5ec", 2)
    s.shape("33,10 45,10 48,18 32,18", "#c1bfce")
    s.line("36,11 42,11", "#fff1de", 2)
    s.line("33,53 46,53", "#67677f", 2)
    s.line("30,60 47,60", "#e5dce5", 2)


if __name__ == "__main__":
    for draw in (possum, frog, jelly, pigeon, moth, shrimp, boxcat, kickflip,
                 highfive, micdrop, yoyo, airmail, sleepycrt, dialup, hourglass,
                 zipfile, trackball, popup, potion, lavalamp):
        sprite = Sprite()
        draw(sprite)
        sprite.save(draw.__name__)
