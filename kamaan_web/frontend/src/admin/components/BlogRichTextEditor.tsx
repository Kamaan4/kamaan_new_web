import { Editor } from '@tinymce/tinymce-react';
import { useCallback } from 'react';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import { blogApi } from '../api';

type Props = {
  value: string;
  onChange: (html: string) => void;
  disabled?: boolean;
};

const apiKey = (import.meta.env.VITE_TINYMCE_API_KEY || '').trim();

export function BlogRichTextEditor({ value, onChange, disabled }: Props) {
  const uploadImage = useCallback(async (blobInfo: { blob: () => Blob; filename: () => string }) => {
    const result = await blogApi.uploadInlineImage(blobInfo.blob(), blobInfo.filename());
    return resolveMediaUrl(result.location);
  }, []);

  if (!apiKey) {
    return (
      <div className="k-admin__rte-fallback">
        <p className="k-admin__hint">
          Set <code>VITE_TINYMCE_API_KEY</code> in <code>frontend/.env.local</code> (dev) or Render
          environment (production build) to enable the rich text editor.
        </p>
        <textarea
          className="k-admin__rte-fallback-textarea"
          rows={16}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    );
  }

  return (
    <div className="k-admin__rte">
      <Editor
        tinymceScriptSrc={`https://cdn.tiny.cloud/1/${apiKey}/tinymce/7/tinymce.min.js`}
        disabled={disabled}
        value={value}
        onEditorChange={(html) => onChange(html)}
        init={{
          height: 520,
          menubar: 'file edit view insert format tools table help',
          plugins: [
            'advlist',
            'autolink',
            'lists',
            'link',
            'image',
            'charmap',
            'preview',
            'anchor',
            'searchreplace',
            'visualblocks',
            'code',
            'fullscreen',
            'insertdatetime',
            'media',
            'table',
            'help',
            'wordcount',
            'powerpaste',
          ],
          toolbar:
            'undo redo | blocks fontsize | bold italic underline strikethrough | forecolor backcolor | ' +
            'alignleft aligncenter alignright alignjustify | bullist numlist outdent indent | ' +
            'link image media table | removeformat | code fullscreen',
          block_formats: 'Paragraph=p; Heading 2=h2; Heading 3=h3; Heading 4=h4; Blockquote=blockquote',
          font_size_formats: '12px 14px 16px 18px 20px 24px 28px 32px 36px 48px',
          powerpaste_word_import: 'merge',
          powerpaste_html_import: 'merge',
          powerpaste_googledocs_import: 'merge',
          paste_data_images: true,
          automatic_uploads: true,
          images_upload_handler: (blobInfo, progress) =>
            new Promise<string>((resolve, reject) => {
              void uploadImage(blobInfo)
                .then((url) => {
                  progress(100);
                  resolve(url);
                })
                .catch((err) => {
                  reject(err instanceof Error ? err.message : 'Image upload failed');
                });
            }),
          link_default_target: '_blank',
          link_assume_external_targets: true,
          relative_urls: false,
          remove_script_host: false,
          convert_urls: true,
          branding: false,
          promotion: false,
          content_style:
            "body { font-family: 'DM Sans', system-ui, sans-serif; font-size: 16px; line-height: 1.65; color: #0a0a0a; }",
          skin: 'oxide',
          content_css: 'default',
        }}
      />
    </div>
  );
}
