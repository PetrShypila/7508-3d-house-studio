#!/usr/bin/env python3
"""Bundle Three.js + OrbitControls + CSS + App JS into a single offline standalone HTML file."""
import os

ROOT = os.path.dirname(os.path.abspath(__file__))

def read(rel):
    with open(os.path.join(ROOT, rel), "r", encoding="utf-8") as f:
        return f.read()

template = read("src/index.template.html")
styles = read("src/styles.css")
three_js = read("vendor/three.min.js")
orbit_js = read("vendor/OrbitControls.js")
app_bundle = "\n\n".join([
    read("src/textures.js"),
    read("src/houseData.js"),
    read("src/houseBuilder.js"),
    read("src/wallEditor2D.js"),
    read("src/app.js"),
])

# Prevent accidental </script> sequence inside bundled JS
three_js = three_js.replace("</script>", "<\\/script>")
orbit_js = orbit_js.replace("</script>", "<\\/script>")
app_bundle = app_bundle.replace("</script>", "<\\/script>")

out = (
    template
    .replace("/*__STYLES__*/", styles)
    .replace("/*__THREE_JS__*/", three_js)
    .replace("/*__ORBIT_JS__*/", orbit_js)
    .replace("/*__APP_BUNDLE__*/", app_bundle)
)

os.makedirs(os.path.join(ROOT, "dist"), exist_ok=True)
index_path = os.path.join(ROOT, "index.html")
with open(index_path, "w", encoding="utf-8") as f:
    f.write(out)

out_path = os.path.join(ROOT, "dist", "Sandpoint_House_3D_Remodel.html")
with open(out_path, "w", encoding="utf-8") as f:
    f.write(out)

print(f"Built {index_path} & {out_path} ({len(out) / 1024:.1f} KB)")
