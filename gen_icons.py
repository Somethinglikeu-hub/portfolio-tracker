# Create simple PNG icons using pure Python (no external deps)
import struct
import zlib

def create_png(size, path):
    width = height = size
    
    pixels = []
    for y in range(height):
        row = []
        for x in range(width):
            # Background gradient
            r = int(15 + (y / height) * 10)
            g = int(15 + (y / height) * 10)
            b = int(26 + (y / height) * 20)
            a = 255
            
            # Chart bars
            bar_w = width // 7
            gap = width // 14
            start_x = width // 5
            heights = [0.55, 0.7, 0.4, 0.8, 0.5]
            colors = [(0, 212, 170), (0, 163, 224), (255, 215, 0), (255, 147, 26), (0, 212, 170)]
            
            for i, (h, (cr, cg, cb)) in enumerate(zip(heights, colors)):
                bx = start_x + i * (bar_w + gap)
                bar_h = int(h * height * 0.7)
                by = height - bar_h - height // 8
                if bx <= x < bx + bar_w and by <= y < height - height // 8:
                    r = int(r * 0.3 + cr * 0.7)
                    g = int(g * 0.3 + cg * 0.7)
                    b = int(b * 0.3 + cb * 0.7)
                    break
            
            # Trend line dots
            points = []
            for i, h in enumerate(heights):
                px = start_x + i * (bar_w + gap) + bar_w // 2
                py = height - int(h * height * 0.7) - height // 8
                points.append((px, py))
            
            for px, py in points:
                if (x - px)**2 + (y - py)**2 <= (max(3, size // 30))**2:
                    r, g, b = 0, 212, 170
                    break
            
            row.extend([r, g, b, a])
        pixels.append(bytes(row))
    
    def png_chunk(chunk_type, data):
        chunk_data = chunk_type + data
        crc = zlib.crc32(chunk_data) & 0xffffffff
        return struct.pack('>I', len(data)) + chunk_data + struct.pack('>I', crc)
    
    ihdr = struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0)
    
    raw_data = b''
    for row in pixels:
        raw_data += b'\x00' + row
    compressed = zlib.compress(raw_data, 9)
    
    png = b'\x89PNG\r\n\x1a\n'
    png += png_chunk(b'IHDR', ihdr)
    png += png_chunk(b'IDAT', compressed)
    png += png_chunk(b'IEND', b'')
    
    with open(path, 'wb') as f:
        f.write(png)
    print(f"Created {path} ({size}x{size})")

create_png(192, '/root/portfolio-tracker/icon-192.png')
create_png(512, '/root/portfolio-tracker/icon-512.png')