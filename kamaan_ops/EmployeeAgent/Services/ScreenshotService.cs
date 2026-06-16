using System.IO;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.Versioning;
using System.Windows.Forms;

namespace EmployeeAgent.Services;

[SupportedOSPlatform("windows")]
public sealed class ScreenshotService
{
    private const int MaxWidth = 1280;
    private const long JpegQuality = 68L;

    public (byte[] Jpeg, int Width, int Height) CapturePrimaryJpeg()
    {
        var screen = Screen.PrimaryScreen?.Bounds ?? new Rectangle(0, 0, 1280, 720);
        using var bmp = new Bitmap(screen.Width, screen.Height, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(bmp))
        {
            g.CopyFromScreen(screen.Left, screen.Top, 0, 0, screen.Size, CopyPixelOperation.SourceCopy);
        }

        int w = bmp.Width;
        int h = bmp.Height;
        using var toEncode = w > MaxWidth ? ResizeBitmap(bmp, MaxWidth, out w, out h) : new Bitmap(bmp);
        using var ms = new MemoryStream();
        SaveJpeg(toEncode, ms, JpegQuality);
        return (ms.ToArray(), w, h);
    }

    private static Bitmap ResizeBitmap(Bitmap src, int maxW, out int w, out int h)
    {
        h = (int)(src.Height * (maxW / (double)src.Width));
        w = maxW;
        var resized = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(resized))
        {
            g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
            g.DrawImage(src, 0, 0, w, h);
        }
        return resized;
    }

    private static void SaveJpeg(Image img, Stream stream, long quality)
    {
        var enc = ImageCodecInfo.GetImageEncoders().First(e => e.FormatID == ImageFormat.Jpeg.Guid);
        using var ep = new EncoderParameters(1);
        ep.Param[0] = new EncoderParameter(Encoder.Quality, quality);
        img.Save(stream, enc, ep);
    }
}
