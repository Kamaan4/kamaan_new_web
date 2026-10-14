import { Router, Request, Response } from "express";
import multer from "multer";
import prisma from "./prisma";
import { requireAuth } from "./auth";
import { guardArea } from "./permission-middleware";

const router = Router();

// Signed-in is not enough: each area needs its permission (see permission-catalog.ts).
router.use("/company", ...guardArea([], ["settings.company"]));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB
  fileFilter: (_req, file, cb) => {
    const allowed = file.mimetype.startsWith("image/");
    if (allowed) cb(null, true);
    else cb(new Error("Only image files are allowed"));
  },
});

// Convert buffer to base64 data URL
function bufferToDataUrl(buffer: Buffer, mimetype: string): string {
  const base64 = buffer.toString("base64");
  return `data:${mimetype};base64,${base64}`;
}

// Upload logo image (stored as base64 data URL in database)
router.post("/company/upload-logo", requireAuth, upload.single("file"), async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });
    const dataUrl = bufferToDataUrl(req.file.buffer, req.file.mimetype);
    await prisma.company.update({
      where: { id: user.companyId },
      data: { logoUrl: dataUrl },
    });
    res.json({ url: dataUrl });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ message: err.message || "Failed to upload logo" });
  }
});

// Upload signature image (stored as base64 data URL in database)
router.post("/company/upload-signature", requireAuth, upload.single("file"), async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });
    const dataUrl = bufferToDataUrl(req.file.buffer, req.file.mimetype);
    await prisma.company.update({
      where: { id: user.companyId },
      data: { signatureUrl: dataUrl },
    });
    res.json({ url: dataUrl });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ message: err.message || "Failed to upload signature" });
  }
});

// Get current company (for settings)
router.get("/company", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const company = await prisma.company.findUnique({
      where: { id: user.companyId },
    });
    if (!company) {
      return res.status(404).json({ message: "Company not found" });
    }
    res.json(company);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch company" });
  }
});

// Update company (settings)
router.put("/company", requireAuth, async (req: Request, res: Response) => {
  try {
    const user: any = (req as any).user;
    const {
      name,
      logoUrl,
      address,
      email,
      phone,
      taxId,
      contactPersonName,
      contactPersonPosition,
      signatureUrl,
      currency,
      timezone,
    } = req.body;

    const company = await prisma.company.findUnique({
      where: { id: user.companyId },
    });
    if (!company) {
      return res.status(404).json({ message: "Company not found" });
    }

    const updated = await prisma.company.update({
      where: { id: user.companyId },
      data: {
        ...(name !== undefined && { name }),
        ...(logoUrl !== undefined && { logoUrl }),
        ...(address !== undefined && { address }),
        ...(email !== undefined && { email }),
        ...(phone !== undefined && { phone }),
        ...(taxId !== undefined && { taxId }),
        ...(contactPersonName !== undefined && { contactPersonName }),
        ...(contactPersonPosition !== undefined && { contactPersonPosition }),
        ...(signatureUrl !== undefined && { signatureUrl }),
        ...(currency !== undefined && { currency }),
        ...(timezone !== undefined && { timezone }),
      },
    });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update company" });
  }
});

export default router;
