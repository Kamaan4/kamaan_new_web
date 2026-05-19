export type ChatAttachment = {
  name: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
};

export type ChatMessageRow = {
  id: string;
  text: string;
  createdAt: string;
  senderUserId: string;
  senderName: string;
  senderDisplayId?: string;
  senderEmail?: string;
  attachment: ChatAttachment | null;
};
