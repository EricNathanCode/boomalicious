import bpy, os
H = os.path.dirname(os.path.abspath(__file__)); s = bpy.context.scene; s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'
s.render.image_settings.file_format = 'JPEG'
for n, w, q in (('base', 2400, 86), ('alarm', 1200, 82), ('glow', 800, 80), ('button', 800, 80)):
    i = bpy.data.images.load(os.path.join(H, 'render', n + '.png')); i.scale(w, w * 9 // 16)
    s.render.image_settings.quality = q; i.save_render(os.path.join(H, '..', 'art', n + '.jpg'), scene=s)
i = bpy.data.images.load(os.path.join(H, 'render', 'base.png')); i.scale(1200, 675); i.save_render(os.path.join(H, '..', 'art', 'share.jpg'), scene=s)
