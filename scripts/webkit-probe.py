#!/usr/bin/env python3
"""
Sonde WebKit (ADR-021) : ouvre une page dans WebKitGTK, le moteur de Safari (WebCore + JavaScriptCore),
et dit si ce qui doit bouger bouge vraiment. Chromium (Playwright) ne suffit pas : WebKit exécute les
scripts avant d'appliquer la feuille de style et lève des exceptions que Chromium tolère.

Installation (Ubuntu, une fois) :
  apt-get install -y --no-install-recommends gir1.2-webkit2-4.1 python3-gi python3-gi-cairo gir1.2-gtk-3.0 xvfb xauth
Utilisation (serveur d'aperçu lancé : npm run preview -- 4324) :
  xvfb-run -a -s "-screen 0 1600x1000x24" python3.12 scripts/webkit-probe.py http://localhost:4324/
  … --scroll "[data-silo-stage]" --wait 11000        (scène silo, jusqu'à l'étape 4, dès 1024 px)
  … --width 390 --height 844 --scroll "[data-silo-stage]"   (téléphone : l'étape suit le défilement)
  … --reduce                                          (préférence « Réduire les animations »)
Sortie : erreurs JavaScript, état du hero et de la scène silo, nombre de pixels qui changent entre deux
images prises à 600 ms d'intervalle (0 = rien ne bouge à l'écran). Mesuré : l'instantané de WebKitGTK ne
capte pas les animations CSS composées (flottement des silos, `transform` en @keyframes) : 0 pixel alors
que les briques bougent. Pour celles-là, comparer getBoundingClientRect() à deux instants.
"""
import argparse
import json

import gi

gi.require_version('Gtk', '3.0')
gi.require_version('WebKit2', '4.1')
from gi.repository import GLib, Gtk, WebKit2  # noqa: E402

parser = argparse.ArgumentParser()
parser.add_argument('url')
parser.add_argument('--width', type=int, default=1440)
parser.add_argument('--height', type=int, default=900)
parser.add_argument('--scroll', help='sélecteur à centrer à l’écran avant de mesurer')
parser.add_argument('--wait', type=int, default=4500, help='attente après le chargement (ms)')
parser.add_argument('--reduce', action='store_true', help='simule « Réduire les animations »')
args = parser.parse_args()

if args.reduce:
    Gtk.Settings.get_default().props.gtk_enable_animations = False

INJECT = """
window.__errors = [];
addEventListener('error', (e) => __errors.push(String(e.message)));
addEventListener('unhandledrejection', (e) => __errors.push('rejet : ' + e.reason));
"""
STATE = r"""
JSON.stringify({
  errors: window.__errors,
  reduce: matchMedia('(prefers-reduced-motion: reduce)').matches,
  motion: document.documentElement.dataset.motion || null,
  hero: document.querySelector('.hero')?.className,
  signals: document.querySelectorAll('.conf-live .conf-signal.is-on').length,
  litNodes: document.querySelectorAll('.conf-flash.is-hit').length,
  silo: document.querySelector('[data-silo]')?.dataset.step,
  siloTokens: [...document.querySelectorAll('.silo-links--wide .silo-tok')].filter((t) => Number(t.style.opacity) > 0).length,
})
"""

win = Gtk.Window()
win.set_default_size(args.width, args.height)
mgr = WebKit2.UserContentManager()
mgr.add_script(WebKit2.UserScript.new(INJECT, WebKit2.UserContentInjectedFrames.TOP_FRAME, WebKit2.UserScriptInjectionTime.START, None, None))
view = WebKit2.WebView.new_with_user_content_manager(mgr)
win.add(view)
win.show_all()
frames = []


def snapshot(then):
    def done(v, res):
        surface = v.get_snapshot_finish(res)
        frames.append(bytes(surface.get_data()))
        then()

    view.get_snapshot(WebKit2.SnapshotRegion.VISIBLE, WebKit2.SnapshotOptions.NONE, None, done)


def report():
    def done(v, res):
        state = json.loads(v.evaluate_javascript_finish(res).to_string())
        a, b = frames
        state['changedPixels'] = sum(1 for i in range(0, min(len(a), len(b)), 4) if a[i : i + 3] != b[i : i + 3])
        print(json.dumps(state, ensure_ascii=False, indent=2))
        Gtk.main_quit()

    view.evaluate_javascript(STATE, -1, None, None, None, done)


def measure():
    snapshot(lambda: GLib.timeout_add(600, lambda: (snapshot(report), False)[1]))
    return False


def on_load(v, event):
    if event != WebKit2.LoadEvent.FINISHED:
        return
    if args.scroll:
        v.evaluate_javascript(f"document.querySelector({json.dumps(args.scroll)})?.scrollIntoView({{ block: 'center' }})", -1, None, None, None, None)
    GLib.timeout_add(args.wait, measure)


view.connect('load-changed', on_load)
GLib.timeout_add(60000, lambda: (print('délai dépassé'), Gtk.main_quit()))
view.load_uri(args.url)
Gtk.main()
