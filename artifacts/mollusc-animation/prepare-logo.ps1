Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Bitmap]::FromFile((Join-Path $PSScriptRoot '../../frontend/src/assets/logo.png'))
$bmp = New-Object System.Drawing.Bitmap(840,600)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($src,[System.Drawing.Rectangle]::new(0,0,840,600),[System.Drawing.Rectangle]::new(160,175,1660,1190),[System.Drawing.GraphicsUnit]::Pixel)
$g.Dispose()
Add-Type -ReferencedAssemblies @([System.Drawing.Bitmap].Assembly.Location, [System.Drawing.Color].Assembly.Location, [System.Collections.Generic.Queue[int]].Assembly.Location) -TypeDefinition @'
using System; using System.Drawing; using System.Collections.Generic;
public class LogoCutout { public static void Run(Bitmap b) {
int[] q=new int[b.Width*b.Height]; int head=0,tail=1; bool[] seen=new bool[b.Width*b.Height]; q[0]=0; seen[0]=true;
while(head<tail) {int i=q[head++],x=i%b.Width,y=i/b.Width; Color c=b.GetPixel(x,y);
if(c.R<215 || c.G<215 || c.B<195) continue;
b.SetPixel(x,y,Color.Transparent);
int[] ns={x>0?i-1:-1,x<b.Width-1?i+1:-1,y>0?i-b.Width:-1,y<b.Height-1?i+b.Width:-1};
foreach(int n in ns) if(n>=0&&!seen[n]) {seen[n]=true;q[tail++]=n;}
} } }
'@
[LogoCutout]::Run($bmp)
$bmp.Save((Join-Path $PSScriptRoot 'reference-shell.png'),[System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose(); $src.Dispose()


