import svgwrite

def create_icon(size, path):
    dwg = svgwrite.Drawing(path, size=(size, size))
    
    # Background
    bg = dwg.rect((0, 0), (size, size), rx=size*0.2, fill="url(#bg)")
    dwg.defs.add(dwg.linearGradient(id="bg", start=(0, 0), end=(1, 1))
        .add_stop_color(0, "#1a1a2e")
        .add_stop_color(1, "#0f0f1a"))
    dwg.add(bg)
    
    # Chart gradient
    chart_grad = dwg.linearGradient(id="chart", start=(0, 1), end=(1, 0))
    chart_grad.add_stop_color(0, "#00d4aa")
    chart_grad.add_stop_color(0.5, "#00a3e0")
    chart_grad.add_stop_color(1, "#ffd700")
    dwg.defs.add(chart_grad)
    
    # Chart bars
    bar_w = size // 7
    gap = size // 14
    start_x = size // 5
    heights = [0.55, 0.7, 0.4, 0.8, 0.5]
    opacities = [0.9, 0.8, 0.7, 0.85, 0.9]
    
    for i, (h, op) in enumerate(zip(heights, opacities)):
        x = start_x + i * (bar_w + gap)
        bar_h = int(h * size * 0.7)
        y = size - bar_h - size // 8
        radius = max(2, size // 50)
        dwg.add(dwg.rect((x, y), (bar_w, bar_h), rx=radius, fill="url(#chart)", opacity=op))
    
    # Trend line
    points = []
    for i, h in enumerate(heights):
        x = start_x + i * (bar_w + gap) + bar_w // 2
        y = size - int(h * size * 0.7) - size // 8
        points.append((x, y))
    
    path_data = "M" + " Q".join(f"{px},{py}" for px, py in points)
    dwg.add(dwg.path(d=path_data, stroke="url(#chart)", stroke_width=max(2, size//50), 
                     fill="none", stroke_linecap="round", stroke_linejoin="round", opacity=0.9))
    
    # Dot markers
    for px, py in points:
        r = max(3, size // 30)
        dwg.add(dwg.circle((px, py), r, fill="#00d4aa"))
    
    dwg.save()
    print(f"Created {path} ({size}x{size})")

# We need to convert SVG to PNG - let's use cairosvg if available or just create simple PNGs via base64
create_icon(192, '/root/portfolio-tracker/icon-192.svg')
create_icon(512, '/root/portfolio-tracker/icon-512.svg')
