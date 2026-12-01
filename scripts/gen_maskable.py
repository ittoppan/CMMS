from PIL import Image, ImageDraw, ImageFont
size=512
img=Image.new("RGB",(size,size),"#0068B5")
draw=ImageDraw.Draw(img)
font_path=r"C:\Windows\Fonts\arialbd.ttf"
font=ImageFont.truetype(font_path, 300)
text="C"
bbox=draw.textbbox((0,0), text, font=font)
tw=bbox[2]-bbox[0]; th=bbox[3]-bbox[1]
x=(size-tw)//2 - bbox[0]
y=(size-th)//2 - bbox[1]
draw.text((x,y), text, font=font, fill="white")
out=r"C:\inetpub\wwwroot\cmms-tpt\frontend\public\icons\icon-maskable-512.png"
img.save(out, "PNG")
print("saved", out)
