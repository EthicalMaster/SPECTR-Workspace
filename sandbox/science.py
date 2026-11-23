"""Convert Turtle frames and Matplotlib figures to ordinary sandbox artifacts."""
import os
import subprocess
import sys
import tempfile
import time

def setup(output='/work'):
    import turtle
    from PIL import Image
    frames = []
    last_frame = 0

    def snapshot(screen):
        canvas = screen.getcanvas()
        canvas.update_idletasks()
        x, y = canvas.winfo_rootx(), canvas.winfo_rooty()
        with tempfile.TemporaryDirectory() as temp:
            path = os.path.join(temp, 'screen.png')
            subprocess.run(['scrot', '-o', path], check=True, stdout=subprocess.DEVNULL)
            with Image.open(path) as image:
                return image.crop((x, y, x + canvas.winfo_width(), y + canvas.winfo_height()))

    original_update = turtle.RawTurtle._update
    def update(pen):
        nonlocal last_frame
        original_update(pen)
        if len(frames) < 24 and time.monotonic() - last_frame >= 0.12:
            last_frame = time.monotonic()
            image = snapshot(pen.screen)
            image.thumbnail((360, 300))
            frames.append(image.convert('P', palette=Image.Palette.ADAPTIVE, colors=64))
    turtle.RawTurtle._update = update

    def capture():
        screen = turtle.Screen()
        screen.update()
        still = snapshot(screen)
        still.save(os.path.join(output, 'turtle.png'))
        if len(frames) >= 2:
            still.thumbnail((360, 300))
            path = os.path.join(output, 'turtle.gif')
            frames[0].save(path, save_all=True, append_images=frames[1:]+[still], duration=160, loop=0)
            if os.path.getsize(path) > 100000:
                os.remove(path)

    turtle.done = turtle.mainloop = turtle.exitonclick = capture
    turtle._Screen.mainloop = turtle._Screen.exitonclick = lambda self: capture()

    def finish():
        if turtle.Turtle._screen is not None:
            capture()
        if 'matplotlib.pyplot' in sys.modules:
            plt = sys.modules['matplotlib.pyplot']
            for number in plt.get_fignums():
                plt.figure(number).savefig(os.path.join(output, 'plot-%s.png' % number), dpi=90)
    return finish
