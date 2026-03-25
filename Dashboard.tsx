import React, { useState, useEffect } from 'react';
import { Editor } from '@tinymce/tinymce-react';
import { TINYMCE_CONFIG } from '../config/tinymce';
import '../styles/tinymce-custom.scss';
import SEOManager from '../components/SEOManager';

function Login({ onLogin }: { onLogin: (user: { id: number, name: string, role: string }) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('https://kamaansolutions.com/login.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}`,
      credentials: 'include',
    });
    const data = await res.json();
    if (data.success) {
      onLogin({ id: data.id, name: data.name, role: data.role });
    } else {
      setError(data.message);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ maxWidth: 320, margin: '80px auto', display: 'flex', flexDirection: 'column', gap: 16, background: '#222', padding: 32, borderRadius: 12 }}>
      <h2 style={{ color: '#2867a4' }}>Login</h2>
      {error && <div style={{ color: 'red' }}>{error}</div>}
      <input value={username} onChange={e => setUsername(e.target.value)} placeholder="Username" style={{ padding: 8, borderRadius: 4 }} />
      <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" style={{ padding: 8, borderRadius: 4 }} />
      <button type="submit" style={{ padding: 10, background: '#2867a4', color: '#fff', border: 'none', borderRadius: 4 }}>Login</button>
    </form>
  );
}

interface DashboardProps {
  user: { id: number, name: string, role: string } | null;
  setUser: React.Dispatch<React.SetStateAction<{ id: number, name: string, role: string } | null>>;
}

const Dashboard: React.FC<DashboardProps> = ({ user, setUser }) => {
  const [activeTab, setActiveTab] = useState<'blogs' | 'seo' | 'reviews' | 'videoReviews'>('blogs');
  const [categories, setCategories] = useState<{id: number, name: string}[]>([]);
  const [categoryIds, setCategoryIds] = useState<number[]>([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [content, setContent] = useState('');
  const [date, setDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });
  const [blogs, setBlogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingBlog, setEditingBlog] = useState<any | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [blogToDelete, setBlogToDelete] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [slug, setSlug] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [metaTitle, setMetaTitle] = useState('');
  const [focusKeywords, setFocusKeywords] = useState('');

  // Review management state
  const [reviews, setReviews] = useState<any[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [showCreateReviewForm, setShowCreateReviewForm] = useState(false);
  const [editingReview, setEditingReview] = useState<any | null>(null);
  const [reviewForm, setReviewForm] = useState({
    reviewer_name: '',
    reviewer_position: '',
    company_name: '',
    company_website: '',
    service_category: [] as string[],
    review_text: '',
    rating: 5,
    is_featured: false,
    is_active: true,
    tag_label: '',
    is_google_review: false,
  });
  const [reviewerImage, setReviewerImage] = useState<File | null>(null);
  const [reviewerImagePreview, setReviewerImagePreview] = useState<string | null>(null);
  const [companyLogo, setCompanyLogo] = useState<File | null>(null);
  const [reviewFormLoading, setReviewFormLoading] = useState(false);
  const [reviewToDelete, setReviewToDelete] = useState<number | null>(null);
  const [showDeleteReviewModal, setShowDeleteReviewModal] = useState(false);
  const [deletingReview, setDeletingReview] = useState(false);

  // Add at the top with other useState imports
  const [videoReviews, setVideoReviews] = useState<any[]>([]);
  const [loadingVideoReviews, setLoadingVideoReviews] = useState(false);

  // State for video review form
  const [videoForm, setVideoForm] = useState({
    title: '',
    description: '',
    order: videoReviews.length + 1,
    videoFile: null as File | null,
    thumbnailFile: null as File | null,
  });
  const [videoFormLoading, setVideoFormLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [editingVideo, setEditingVideo] = useState<any | null>(null);

  // Reset form when opening/closing
  useEffect(() => {
    if (showCreateReviewForm) {
      if (editingReview) {
        setReviewForm({
          reviewer_name: editingReview.reviewer_name || '',
          reviewer_position: editingReview.reviewer_position || '',
          company_name: editingReview.company_name || '',
          company_website: editingReview.company_website || '',
          service_category: editingReview.service_category ? (Array.isArray(editingReview.service_category) ? editingReview.service_category : String(editingReview.service_category).split(',').map((s: string) => s.trim())) : [],
          review_text: editingReview.review_text || '',
          rating: editingReview.rating || 5,
          is_featured: !!editingReview.is_featured,
          is_active: !!editingReview.is_active,
          tag_label: editingReview.tag_label || '',
          is_google_review: !!editingReview.is_google_review,
        });
        setReviewerImagePreview(editingReview.reviewer_image || null);
      } else {
        setReviewForm({
          reviewer_name: '',
          reviewer_position: '',
          company_name: '',
          company_website: '',
          service_category: [],
          review_text: '',
          rating: 5,
          is_featured: false,
          is_active: true,
          tag_label: '',
          is_google_review: false,
        });
        setReviewerImage(null);
        setReviewerImagePreview(null);
        setCompanyLogo(null);
      }
    }
  }, [showCreateReviewForm, editingReview]);

  // Image preview handlers
  useEffect(() => {
    if (reviewerImage) {
      const url = URL.createObjectURL(reviewerImage);
      setReviewerImagePreview(url);
      return () => URL.revokeObjectURL(url);
    }
  }, [reviewerImage]);
  useEffect(() => {
    // companyLogoPreview effect removed
  }, [companyLogo]);

  // Handle form field changes
  const handleReviewFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    if (name === 'service_category') {
      const checked = (e.target as HTMLInputElement).checked;
      setReviewForm(f => {
        const arr = Array.isArray(f.service_category) ? f.service_category : [];
        if (checked) {
          return { ...f, service_category: [...arr, value] };
        } else {
          return { ...f, service_category: arr.filter((cat: string) => cat !== value) };
        }
      });
    } else if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked;
      setReviewForm(f => ({ ...f, [name]: checked }));
    } else {
      setReviewForm(f => ({ ...f, [name]: value }));
    }
  };

  // Handle review form submit
  const handleReviewFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewFormLoading(true);
    try {
      const formData = new FormData();
      Object.entries(reviewForm).forEach(([key, value]) => {
        if (key === 'service_category') {
          formData.append('service_category', Array.isArray(value) ? value.join(',') : String(value));
        } else if (typeof value === 'boolean') {
          formData.append(key, value ? '1' : '0');
        } else {
          formData.append(key, String(value));
        }
      });
      if (reviewerImage) formData.append('reviewer_image', reviewerImage);
      if (companyLogo) formData.append('company_logo', companyLogo);
      let url = 'https://kamaansolutions.com/create_review.php';
      if (editingReview) {
        url = 'https://kamaansolutions.com/update_review.php';
        formData.append('id', String(editingReview.id));
      }
      const res = await fetch(url, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (data.success) {
        alert(editingReview ? 'Review updated!' : 'Review created!');
        setShowCreateReviewForm(false);
        setEditingReview(null);
        setReviewerImage(null);
        setCompanyLogo(null);
        // Refresh reviews
        setLoadingReviews(true);
        fetch('https://kamaansolutions.com/get_reviews.php')
          .then(res => res.json())
          .then(data => setReviews(data.success ? data.reviews : []))
          .finally(() => setLoadingReviews(false));
      } else {
        alert('Error: ' + data.message);
      }
    } catch (err) {
      alert('Error submitting review.');
    } finally {
      setReviewFormLoading(false);
    }
  };

  useEffect(() => {
    if (image) {
      const url = URL.createObjectURL(image);
      setImagePreview(url);
      return () => URL.revokeObjectURL(url);
    } else {
      setImagePreview(null);
    }
  }, [image]);

  // Fetch blogs when component mounts or when a new blog is created
  const fetchBlogs = async () => {
    setLoading(true);
    try {
      const response = await fetch('https://kamaansolutions.com/get_blogs.php', {
        credentials: 'include',
      });
      const data = await response.json();
      if (data.success) {
        setBlogs(data.blogs);
      } else {
        console.error('Error fetching blogs:', data.message);
      }
    } catch (error) {
      console.error('Error fetching blogs:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchBlogs();
    }
  }, [user]);

  // Fetch categories from backend
  useEffect(() => {
    fetch('https://kamaansolutions.com/get_categories.php')
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setCategories(data.categories);
        }
      });
  }, []);

  // Fetch reviews when Reviews tab is active
  useEffect(() => {
    if (activeTab === 'reviews') {
      setLoadingReviews(true);
      fetch('https://kamaansolutions.com/get_reviews.php')
        .then(res => res.json())
        .then(data => {
          if (data.success) {
            setReviews(data.reviews);
          } else {
            setReviews([]);
          }
        })
        .catch(() => setReviews([]))
        .finally(() => setLoadingReviews(false));
    }
  }, [activeTab]);

  // Fetch video reviews on mount
  useEffect(() => {
    setLoadingVideoReviews(true);
    fetch('https://kamaansolutions.com/get_video_reviews.php')
      .then(res => res.json())
      .then(data => setVideoReviews(data.success ? data.video_reviews : []))
      .catch(() => setVideoReviews([]))
      .finally(() => setLoadingVideoReviews(false));
  }, []);

  // Handle form field changes
  const handleVideoFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    if (type === 'file') {
      const file = (e.target as HTMLInputElement).files?.[0] || null;
      setVideoForm(f => ({ ...f, [name]: file }));
    } else {
      setVideoForm(f => ({ ...f, [name]: value }));
    }
  };

  // Handle video review form submit (UI only, no backend yet)
  const handleVideoFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVideoFormLoading(true);
    setUploadProgress(0);
    
    try {
      const formData = new FormData();
      formData.append('title', videoForm.title);
      formData.append('description', videoForm.description);
      formData.append('order', String(videoForm.order));
      
      if (videoForm.videoFile) {
        formData.append('videoFile', videoForm.videoFile);
      }
      if (videoForm.thumbnailFile) {
        formData.append('thumbnailFile', videoForm.thumbnailFile);
      }

      // Add ID for updates
      if (editingVideo) {
        formData.append('id', editingVideo.id);
      }

      // Simulate upload progress (replace with real progress tracking)
      const simulateProgress = () => {
        return new Promise<void>((resolve) => {
          const interval = setInterval(() => {
            setUploadProgress(prev => {
              if (prev >= 90) { // Stop at 90% until we get server response
                clearInterval(interval);
                resolve();
                return 90;
              }
              return prev + Math.random() * 10;
            });
          }, 200);
        });
      };

      // Start progress simulation
      simulateProgress();

      // Make API call
      const url = editingVideo 
        ? 'https://kamaansolutions.com/update_video_review.php'
        : 'https://kamaansolutions.com/upload_video_review.php';

      const response = await fetch(url, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      const data = await response.json();

      if (data.success) {
        setUploadProgress(100);
        setTimeout(() => {
          // Refresh video reviews list
          setLoadingVideoReviews(true);
          fetch('https://kamaansolutions.com/get_video_reviews.php')
            .then(res => res.json())
            .then(data => setVideoReviews(data.success ? data.video_reviews : []))
            .finally(() => setLoadingVideoReviews(false));
          
          // Reset form
          setVideoForm({ title: '', description: '', order: videoReviews.length + 2, videoFile: null, thumbnailFile: null });
          setEditingVideo(null);
          alert(editingVideo ? 'Video review updated!' : 'Video review uploaded successfully!');
        }, 500);
      } else {
        throw new Error(data.message || 'Upload failed');
      }
    } catch (error) {
      alert('Error: ' + (error instanceof Error ? error.message : 'Upload failed'));
    } finally {
      setVideoFormLoading(false);
      setUploadProgress(0);
    }
  };

  // Handle edit
  const handleEditVideo = (video: any) => {
    setEditingVideo(video);
    setVideoForm({
      title: video.title,
      description: video.description,
      order: video.order,
      videoFile: null,
      thumbnailFile: null,
    });
  };

  // Handle delete
  const handleDeleteVideo = async (id: number) => {
    if (!confirm('Are you sure you want to delete this video review?')) {
      return;
    }

    try {
      const formData = new FormData();
      formData.append('id', String(id));

      const response = await fetch('https://kamaansolutions.com/delete_video_review.php', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      const data = await response.json();

      if (data.success) {
        // Refresh video reviews list
        setLoadingVideoReviews(true);
        fetch('https://kamaansolutions.com/get_video_reviews.php')
          .then(res => res.json())
          .then(data => setVideoReviews(data.success ? data.video_reviews : []))
          .finally(() => setLoadingVideoReviews(false));
        
        alert('Video review deleted successfully!');
      } else {
        alert('Error: ' + data.message);
      }
    } catch (error) {
      alert('Error deleting video review');
    }
  };

  // Handle order change
  const handleOrderChange = async (id: number, newOrder: number) => {
    try {
      const video = videoReviews.find(v => v.id === id);
      if (!video) return;

      const formData = new FormData();
      formData.append('id', String(id));
      formData.append('title', video.title);
      formData.append('description', video.description);
      formData.append('order', String(newOrder));

      const response = await fetch('https://kamaansolutions.com/update_video_review.php', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      const data = await response.json();

      if (data.success) {
        // Refresh video reviews list
        setLoadingVideoReviews(true);
        fetch('https://kamaansolutions.com/get_video_reviews.php')
          .then(res => res.json())
          .then(data => setVideoReviews(data.success ? data.video_reviews : []))
          .finally(() => setLoadingVideoReviews(false));
      } else {
        alert('Error updating order: ' + data.message);
      }
    } catch (error) {
      alert('Error updating order');
    }
  };

  if (!user) {
    return <Login onLogin={u => setUser(u)} />;
  }

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setImage(e.target.files[0]);
    }
  };

  const handleEdit = (blog: any) => {
    // Always use the latest blog object from blogs state
    const latestBlog = blogs.find(b => b.id === blog.id) || blog;
    console.log('Editing blog:', latestBlog);
    setShowCreateForm(true);
    setEditingBlog(latestBlog);
    setTitle(latestBlog.title);
    setAuthor(latestBlog.author || latestBlog.author_name || '');
    setContent(latestBlog.content);
    // Ensure categoryIds is always a unique array of numbers
    setCategoryIds(Array.isArray(latestBlog.categories) ? Array.from(new Set(latestBlog.categories.map((c: any) => Number(c.id)))) : []);
    setDate(latestBlog.created_at ? latestBlog.created_at.split(' ')[0] : '');
    setImagePreview(latestBlog.image_url ? `https://kamaansolutions.com/${latestBlog.image_url}` : null);
    setImage(null);
    setSlug(blog.slug || '');
    setMetaDescription(blog.meta_description || '');
    setMetaTitle(blog.meta_title || '');
    setFocusKeywords(blog.focus_keywords || '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const cleanedContent = content.replace(/&nbsp;/g, ' ');
      const formData = new FormData();
      formData.append('title', title);
      formData.append('content', cleanedContent);
      formData.append('author', author);
      formData.append('date', date);
      formData.append('user_id', String(user.id)); // pass user id as string
      // Ensure categoryIds is unique before sending
      Array.from(new Set(categoryIds)).forEach(cid => formData.append('category_ids[]', String(cid)));
      if (image) {
        formData.append('image', image);
      }
      formData.append('slug', slug);
      formData.append('meta_description', metaDescription);
      formData.append('meta_title', metaTitle);
      formData.append('focus_keywords', focusKeywords);
      if (editingBlog) {
        formData.append('id', editingBlog.id);
        const response = await fetch('https://kamaansolutions.com/update_blog.php', {
          method: 'POST',
          body: formData,
          credentials: 'include',
        });
        const data = await response.json();
        if (data.success) {
          alert('Blog updated successfully!');
          setShowCreateForm(false);
          setEditingBlog(null);
          setImage(null);
          setTitle('');
          setAuthor('');
          setContent('');
          setDate(new Date().toISOString().split('T')[0]);
          setImagePreview(null);
          setLoading(false);
          // Force refetch and wait for it to complete before allowing another edit
          await fetchBlogs();
        } else {
          alert('Error updating blog: ' + data.message);
          setLoading(false);
        }
      } else {
        const response = await fetch('https://kamaansolutions.com/create_blog.php', {
          method: 'POST',
          body: formData,
          credentials: 'include',
        });
        const data = await response.json();
        if (data.success) {
          alert('Blog created successfully!');
          setShowCreateForm(false);
          setImage(null);
          setTitle('');
          setAuthor('');
          setContent('');
          setDate(new Date().toISOString().split('T')[0]);
          setImagePreview(null);
          // Force refetch and wait for it to complete before allowing another edit
          await fetchBlogs();
        } else {
          alert('Error creating blog: ' + data.message);
        }
      }
    } catch (error) {
      console.error('Error submitting blog:', error);
      alert('Error creating/updating blog. Please try again.');
    }
  };

  const handleDeleteClick = (id: number) => {
    setBlogToDelete(id);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!blogToDelete) return;
    try {
      const res = await fetch(`https://kamaansolutions.com/delete_blog.php?id=${blogToDelete}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json();
      if (data.success) {
        alert('Blog deleted successfully!');
        fetchBlogs();
      } else {
        alert('Error deleting blog: ' + data.message);
      }
    } catch (err) {
      alert('Error deleting blog.');
    }
    setShowDeleteModal(false);
    setBlogToDelete(null);
  };

  const cancelDelete = () => {
    setShowDeleteModal(false);
    setBlogToDelete(null);
  };

  const handleDeleteReviewClick = (id: number) => {
    setReviewToDelete(id);
    setShowDeleteReviewModal(true);
  };

  const handleEditReview = (review: any) => {
    console.log('Editing review:', review, 'ID:', review.id);
    setShowCreateReviewForm(true);
    setEditingReview(review);
  };

  const confirmDeleteReview = async () => {
    if (!reviewToDelete) return;
    setDeletingReview(true);
    try {
      const res = await fetch('https://kamaansolutions.com/delete_review.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `id=${encodeURIComponent(reviewToDelete)}`,
      });
      const data = await res.json();
      if (data.success) {
        setReviews(reviews => reviews.filter(r => r.id !== reviewToDelete));
        setShowDeleteReviewModal(false);
        setReviewToDelete(null);
      } else {
        alert('Error deleting review: ' + data.message);
      }
    } catch (err) {
      alert('Error deleting review.');
    } finally {
      setDeletingReview(false);
    }
  };

  const cancelDeleteReview = () => {
    setShowDeleteReviewModal(false);
    setReviewToDelete(null);
  };

  // Search filter
  const filteredBlogs = blogs.filter(blog => {
    const searchLower = search.toLowerCase();
    const titleMatch = blog.title.toLowerCase().includes(searchLower);
    const authorMatch = blog.author_name && blog.author_name.toLowerCase().includes(searchLower);
    const userMatch = blog.user_name && blog.user_name.toLowerCase().includes(searchLower);
    const categoryMatch = blog.categories && blog.categories.some((c: any) => c.name.toLowerCase().includes(searchLower));
    return titleMatch || authorMatch || userMatch || categoryMatch;
  });

  return (
    <div style={{ minHeight: '100vh', background: '#111', color: '#fff', padding: '20px', paddingTop: '84px' }}>
      <div style={{ maxWidth: 1200, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
          <h1 style={{ fontSize: 'clamp(2rem, 3vw, 3rem)', margin: 0 }}>Dashboard</h1>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <span style={{ color: '#aaa' }}>Welcome, {user.name}</span>
            <button 
              onClick={() => setUser(null)} 
              style={{ 
                background: '#444', 
                color: '#fff', 
                border: 'none', 
                borderRadius: 4, 
                padding: '8px 16px',
                cursor: 'pointer'
              }}
            >
              Logout
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div style={{ 
          display: 'flex', 
          marginBottom: 32, 
          borderBottom: '2px solid #333',
          gap: 0
        }}>
          <button
            onClick={() => setActiveTab('blogs')}
            style={{
              padding: '16px 32px',
              background: activeTab === 'blogs' ? '#2867a4' : 'transparent',
              color: activeTab === 'blogs' ? 'white' : '#2867a4',
              border: 'none',
              cursor: 'pointer',
              fontWeight: 600,
              borderRadius: '8px 8px 0 0',
              transition: 'all 0.3s ease',
              fontSize: 'clamp(1rem, 1.5vw, 1.2rem)'
            }}
          >
            Blog Management
          </button>
          <button
            onClick={() => setActiveTab('seo')}
            style={{
              padding: '16px 32px',
              background: activeTab === 'seo' ? '#2867a4' : 'transparent',
              color: activeTab === 'seo' ? 'white' : '#2867a4',
              border: 'none',
              cursor: 'pointer',
              fontWeight: 600,
              borderRadius: '8px 8px 0 0',
              transition: 'all 0.3s ease',
              fontSize: 'clamp(1rem, 1.5vw, 1.2rem)'
            }}
          >
            SEO Management
          </button>
          <button
            onClick={() => setActiveTab('reviews')}
            style={{
              padding: '16px 32px',
              background: activeTab === 'reviews' ? '#2867a4' : 'transparent',
              color: activeTab === 'reviews' ? 'white' : '#2867a4',
              border: 'none',
              cursor: 'pointer',
              fontWeight: 600,
              borderRadius: '8px 8px 0 0',
              transition: 'all 0.3s ease',
              fontSize: 'clamp(1rem, 1.5vw, 1.2rem)'
            }}
          >
            Reviews
          </button>
          <button
            onClick={() => setActiveTab('videoReviews')}
            style={{
              padding: '16px 32px',
              background: activeTab === 'videoReviews' ? '#2867a4' : 'transparent',
              color: activeTab === 'videoReviews' ? 'white' : '#2867a4',
              border: 'none',
              cursor: 'pointer',
              fontWeight: 600,
              borderRadius: '8px 8px 0 0',
              transition: 'all 0.3s ease',
              fontSize: 'clamp(1rem, 1.5vw, 1.2rem)'
            }}
          >
            Video Reviews
          </button>
        </div>

        {/* Tab Content */}
        {activeTab === 'blogs' ? (
          <>
            {!showCreateForm && (
              <button
                onClick={() => setShowCreateForm(true)}
                style={{
                  background: '#2867a4',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 8,
                  padding: '12px 24px',
                  cursor: 'pointer',
                  fontWeight: 600,
                  marginBottom: 24,
                  fontSize: 'clamp(1rem, 1.5vw, 1.1rem)'
                }}
              >
                Create New Blog
              </button>
            )}
            {!showCreateForm && (
              <div style={{ marginBottom: 24 }}>
                <input
                  type="text"
                  placeholder="Search blogs..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{ width: 280, padding: 8, borderRadius: 4, background: '#222', color: '#fff', border: '1px solid #444' }}
                />
              </div>
            )}
            {showCreateForm ? (
              <div>
                <h2>{editingBlog ? 'Edit Blog' : 'Create New Blog'}</h2>
                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16, width: '100%' }}>
                  <label style={{ width: '100%' }}>
                    Blog Image:
                    <input type="file" accept="image/*" onChange={handleImageChange} style={{ width: '100%' }} />
                  </label>
                  {imagePreview && (
                    <img src={imagePreview} alt="Preview" style={{ maxWidth: 240, maxHeight: 180, margin: '12px 0', borderRadius: 8, border: '1px solid #444' }} />
                  )}
                  <label style={{ width: '100%' }}>
                    Title:
                    <input value={title} onChange={e => setTitle(e.target.value)} style={{ padding: 8, borderRadius: 4, width: '100%' }} required />
                  </label>
                  <label style={{ width: '100%' }}>
                    Meta Title:
                    <input value={metaTitle} onChange={e => setMetaTitle(e.target.value)} style={{ padding: 8, borderRadius: 4, width: '100%' }} maxLength={60} required />
                    <small>SEO title (max 60 chars)</small>
                  </label>
                  <label style={{ width: '100%' }}>
                    Focus Keywords:
                    <input value={focusKeywords} onChange={e => setFocusKeywords(e.target.value)} style={{ padding: 8, borderRadius: 4, width: '100%' }} maxLength={255} required />
                    <small>SEO keywords (max 255 chars)</small>
                  </label>
                  <label style={{ width: '100%' }}>
                    Categories:
                    <div style={{ display: 'flex', gap: 12 }}>
                      {categories.map(cat => (
                        <label key={cat.id}>
                          <input
                            type="checkbox"
                            value={cat.id}
                            checked={categoryIds.includes(Number(cat.id))}
                            onChange={e => {
                              if (e.target.checked) {
                                setCategoryIds(Array.from(new Set([...categoryIds, Number(cat.id)])));
                              } else {
                                setCategoryIds(categoryIds.filter(id => id !== Number(cat.id)));
                              }
                            }}
                          />
                          {cat.name}
                        </label>
                      ))}
                    </div>
                  </label>
                  <label style={{ width: '100%' }}>
                    Author:
                    <input value={author} onChange={e => setAuthor(e.target.value)} style={{ padding: 8, borderRadius: 4, width: '100%' }} required />
                  </label>
                  <label style={{ width: '100%' }}>
                    Date:
                    <input type="date" value={date} onChange={e => setDate(e.target.value)} required style={{ padding: 8, borderRadius: 4, width: '100%' }} />
                  </label>
                  <label style={{ width: '100%' }}>
                    Slug:
                    <input value={slug} onChange={e => setSlug(e.target.value)} style={{ padding: 8, borderRadius: 4, width: '100%' }} required />
                    <small>URL-friendly, unique (e.g. my-awesome-blog)</small>
                  </label>
                  <label style={{ width: '100%' }}>
                    Meta Description:
                    <textarea value={metaDescription} onChange={e => setMetaDescription(e.target.value)} style={{ padding: 8, borderRadius: 4, width: '100%' }} maxLength={160} required />
                    <small>SEO description (max 160 chars)</small>
                  </label>
                  <label style={{ width: '100%' }}>
                    Content:
                    <div style={{ marginTop: 8 }}>
                      <Editor
                        apiKey={TINYMCE_CONFIG.apiKey}
                        value={content}
                        onEditorChange={(content) => setContent(content)}
                        init={TINYMCE_CONFIG}
                      />
                    </div>
                  </label>
                  <div style={{ display: 'flex', gap: 16, width: '100%' }}>
                    <button type="submit" style={{ flex: 1, padding: 10, background: '#2867a4', color: '#fff', border: 'none', borderRadius: 4 }} disabled={loading}>{editingBlog ? 'Update' : 'Submit'}</button>
                    <button type="button" onClick={() => { setShowCreateForm(false); setEditingBlog(null); setImage(null); setTitle(''); setAuthor(''); setContent(''); setDate(new Date().toISOString().split('T')[0]); setImagePreview(null); setCategoryIds([]); setSlug(''); setMetaDescription(''); setMetaTitle(''); setFocusKeywords(''); }} style={{ flex: 1, padding: 10, background: '#444', color: '#fff', border: 'none', borderRadius: 4 }}>Cancel</button>
                  </div>
                </form>
              </div>
            ) : (
              <>
                <h2 style={{ marginBottom: 24, fontSize: 'clamp(1.5rem, 2.5vw, 2.5rem)' }}>All Blogs</h2>
                {loading ? (
                  <div style={{ color: '#aaa', fontSize: 'clamp(1rem, 1.5vw, 1.2rem)' }}>Loading blogs...</div>
                ) : filteredBlogs.length === 0 ? (
                  <div style={{ color: '#aaa', fontSize: 'clamp(1rem, 1.5vw, 1.2rem)' }}>No blogs found. Create your first blog!</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {filteredBlogs.map((blog) => (
                      <div key={blog.id} style={{ 
                        background: '#333', 
                        padding: 20, 
                        borderRadius: 8, 
                        border: '1px solid #444',
                        display: 'flex',
                        gap: 16,
                        alignItems: 'flex-start',
                        position: 'relative'
                      }}>
                        {blog.image_url ? (
                          <img 
                            src={`https://kamaansolutions.com/${blog.image_url}`} 
                            alt={blog.title}
                            style={{ 
                              width: 120, 
                              height: 80, 
                              objectFit: 'cover', 
                              borderRadius: 4,
                              flexShrink: 0
                            }} 
                          />
                        ) : (
                          <img 
                            src={'/assets/images/blogs/logo.png'} 
                            alt="Blog Placeholder"
                            style={{ 
                              width: 120, 
                              height: 80, 
                              objectFit: 'cover', 
                              borderRadius: 4,
                              flexShrink: 0
                            }} 
                          />
                        )}
                        <div style={{ flex: 1 }}>
                          <h3 style={{ 
                            fontSize: 'clamp(1.1rem, 1.8vw, 1.4rem)', 
                            marginBottom: 8, 
                            color: '#2867a4' 
                          }}>
                            {blog.title}
                          </h3>
                          <div style={{ fontSize: 14, color: '#aaa', marginBottom: 4 }}>
                            <b>Author:</b> {blog.author_name} &nbsp; | &nbsp;
                            <b>Created by:</b> {blog.user_name || 'Unknown'}
                          </div>
                          <div style={{ fontSize: 13, color: '#aaa', marginBottom: 4 }}>
                            <b>Categories:</b> {blog.categories && blog.categories.map((c: any) => c.name).join(', ')}
                          </div>
                          <p style={{ 
                            fontSize: 'clamp(0.9rem, 1.3vw, 1rem)', 
                            color: '#ccc', 
                            marginBottom: 8,
                            lineHeight: 1.4
                          }}>
                            {blog.excerpt}
                          </p>
                          <div style={{ 
                            display: 'flex', 
                            gap: 16, 
                            fontSize: 'clamp(0.8rem, 1.2vw, 0.9rem)', 
                            color: '#999' 
                          }}>
                            <span>{blog.created_at ? new Date(blog.created_at).toLocaleDateString() : ''}</span>
                          </div>
                        </div>
                        {/* Edit button - visible to all users */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, position: 'absolute', right: 20, top: 20 }}>
                          <button
                            style={{ background: '#2867a4', color: '#fff', border: 'none', borderRadius: 4, padding: '6px 14px', fontWeight: 600, cursor: 'pointer' }}
                            onClick={() => handleEdit(blog)}
                          >Edit</button>
                          {/* Delete button - only visible to admin users */}
                          {user.role === 'admin' && (
                            <button
                              style={{ background: '#c0392b', color: '#fff', border: 'none', borderRadius: 4, padding: '6px 14px', fontWeight: 600, cursor: 'pointer' }}
                              onClick={() => handleDeleteClick(blog.id)}
                            >Delete</button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </>
        ) : activeTab === 'seo' ? (
          <SEOManager />
        ) : activeTab === 'reviews' ? (
          <div>
            <h2 style={{ marginBottom: 24, fontSize: 'clamp(1.5rem, 2.5vw, 2.5rem)' }}>Review Management</h2>
            {showCreateReviewForm ? (
              <form onSubmit={handleReviewFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16, width: '100%', maxWidth: 600, background: '#222', padding: 24, borderRadius: 12 }}>
                <h3 style={{ margin: 0 }}>{editingReview ? 'Edit Review' : 'Create New Review'}</h3>
                <label>
                  Reviewer Name:
                  <input name="reviewer_name" value={reviewForm.reviewer_name} onChange={handleReviewFormChange} style={{ padding: 8, borderRadius: 4, width: '100%' }} required />
                </label>
                <label>
                  Reviewer Position:
                  <input name="reviewer_position" value={reviewForm.reviewer_position} onChange={handleReviewFormChange} style={{ padding: 8, borderRadius: 4, width: '100%' }} />
                </label>
                <label>
                  Company Name:
                  <input name="company_name" value={reviewForm.company_name} onChange={handleReviewFormChange} style={{ padding: 8, borderRadius: 4, width: '100%' }} />
                </label>
                <label>
                  Company Website:
                  <input name="company_website" value={reviewForm.company_website || ''} onChange={handleReviewFormChange} style={{ padding: 8, borderRadius: 4, width: '100%' }} placeholder="https://company.com" />
                </label>
                <label>
                  Service Category:
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    {['Design', 'Develop', 'Manage', 'Market', 'Team', 'All'].map(cat => (
                      <label key={cat} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <input
                          type="checkbox"
                          name="service_category"
                          value={cat}
                          checked={Array.isArray(reviewForm.service_category) && reviewForm.service_category.includes(cat)}
                          onChange={handleReviewFormChange}
                        />
                        {cat}
                      </label>
                    ))}
                  </div>
                </label>
                <label>
                  Review Text:
                  <textarea name="review_text" value={reviewForm.review_text} onChange={handleReviewFormChange} style={{ padding: 8, borderRadius: 4, width: '100%' }} rows={4} required />
                </label>
                <label>
                  Rating:
                  <input name="rating" type="number" min={1} max={5} value={reviewForm.rating} onChange={handleReviewFormChange} style={{ padding: 8, borderRadius: 4, width: 80 }} required />
                </label>
                <label>
                  Reviewer Image:
                  <input type="file" accept="image/*" onChange={e => setReviewerImage(e.target.files && e.target.files[0] ? e.target.files[0] : null)} />
                  {reviewerImagePreview && <img src={reviewerImagePreview} alt="Preview" style={{ width: 64, height: 64, borderRadius: '50%', marginTop: 8, objectFit: 'cover', border: '1px solid #444' }} />}
                </label>
                <label>
                  Tag Label (optional):
                  <input name="tag_label" value={reviewForm.tag_label} onChange={handleReviewFormChange} style={{ padding: 8, borderRadius: 4, width: '100%' }} placeholder="e.g. React Apps, Branding, SEO..." />
                </label>
                {/* Remove company logo upload and preview */}
                <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input type="checkbox" name="is_featured" checked={reviewForm.is_featured} onChange={handleReviewFormChange} /> Featured
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input type="checkbox" name="is_active" checked={reviewForm.is_active} onChange={handleReviewFormChange} /> Active
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input type="checkbox" name="is_google_review" checked={reviewForm.is_google_review} onChange={handleReviewFormChange} /> Google Review
                </label>
                <div style={{ display: 'flex', gap: 16 }}>
                  <button type="submit" style={{ flex: 1, padding: 10, background: '#2867a4', color: '#fff', border: 'none', borderRadius: 4 }} disabled={reviewFormLoading}>{editingReview ? 'Update' : 'Submit'}</button>
                  <button type="button" onClick={() => { setShowCreateReviewForm(false); setEditingReview(null); setReviewerImage(null); setCompanyLogo(null); }} style={{ flex: 1, padding: 10, background: '#444', color: '#fff', border: 'none', borderRadius: 4 }}>Cancel</button>
                </div>
              </form>
            ) : (
              <>
                <button
                  onClick={() => { setShowCreateReviewForm(true); setEditingReview(null); }}
                  style={{
                    background: '#2867a4',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 8,
                    padding: '12px 24px',
                    cursor: 'pointer',
                    fontWeight: 600,
                    marginBottom: 24,
                    fontSize: 'clamp(1rem, 1.5vw, 1.1rem)'
                  }}
                >
                  Create New Review
                </button>
                {loadingReviews ? (
                  <div style={{ color: '#aaa', fontSize: 'clamp(1rem, 1.5vw, 1.2rem)' }}>Loading reviews...</div>
                ) : reviews.length === 0 ? (
                  <div style={{ color: '#aaa', fontSize: 'clamp(1rem, 1.5vw, 1.2rem)' }}>No reviews found. Create your first review!</div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', background: '#222', color: '#fff', borderRadius: 8 }}>
                      <thead>
                        <tr style={{ background: '#2867a4', color: '#fff' }}>
                          <th style={{ padding: 12, borderRadius: '8px 0 0 0' }}>Reviewer</th>
                          <th style={{ padding: 12 }}>Company</th>
                          <th style={{ padding: 12 }}>Category</th>
                          <th style={{ padding: 12 }}>Rating</th>
                          <th style={{ padding: 12 }}>Review</th>
                          <th style={{ padding: 12, borderRadius: '0 8px 0 0' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reviews.map((review) => (
                          <tr key={review.id} style={{ borderBottom: '1px solid #333' }}>
                            <td style={{ padding: 10 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                {review.reviewer_image && <img src={review.reviewer_image} alt={review.reviewer_name} style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover', border: '1px solid #444' }} />}
                                <div>
                                  <div style={{ fontWeight: 700 }}>{review.reviewer_name}</div>
                                  <div style={{ fontSize: 13, color: '#bbb' }}>{review.reviewer_position}</div>
                                </div>
                              </div>
                            </td>
                            <td style={{ padding: 10 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                {review.company_website ? (
                                  <img
                                    src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(review.company_website)}`}
                                    alt={review.company_name}
                                    style={{ width: 24, height: 24, borderRadius: 4, objectFit: 'cover', background: '#fff', padding: 2 }}
                                    onError={e => {
                                      const target = e.target as HTMLImageElement;
                                      target.onerror = null;
                                      target.src = 'data:image/svg+xml;utf8,<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect width="24" height="24" rx="4" fill="%23e0e7ef"/><path d="M6 18V10.8C6 10.3582 6.35817 10 6.8 10H17.2C17.6418 10 18 10.3582 18 10.8V18" stroke="%23336aad" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><rect x="8" y="13" width="2" height="5" rx="1" fill="%23336aad"/><rect x="14" y="13" width="2" height="5" rx="1" fill="%23336aad"/></svg>';
                                    }}
                                  />
                                ) : (
                                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect width="24" height="24" rx="4" fill="#e0e7ef"/><path d="M6 18V10.8C6 10.3582 6.35817 10 6.8 10H17.2C17.6418 10 18 10.3582 18 10.8V18" stroke="#336aad" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><rect x="8" y="13" width="2" height="5" rx="1" fill="#336aad"/><rect x="14" y="13" width="2" height="5" rx="1" fill="#336aad"/></svg>
                                )}
                                <span>{review.company_name}</span>
                              </div>
                            </td>
                            <td style={{ padding: 10 }}>{review.service_category.join(', ')}</td>
                            <td style={{ padding: 10 }}>{'★'.repeat(review.rating)}</td>
                            <td style={{ padding: 10, maxWidth: 220, color: '#ccc' }}>{review.review_text_preview}</td>
                            <td style={{ padding: 10 }}>
                              <button
                                style={{ background: '#2867a4', color: '#fff', border: 'none', borderRadius: 4, padding: '6px 14px', fontWeight: 600, cursor: 'pointer', marginRight: 8 }}
                                onClick={() => handleEditReview(review)}
                              >Edit</button>
                              <button
                                style={{ background: '#c0392b', color: '#fff', border: 'none', borderRadius: 4, padding: '6px 14px', fontWeight: 600, cursor: 'pointer' }}
                                onClick={() => handleDeleteReviewClick(review.id)}
                                disabled={deletingReview && reviewToDelete === review.id}
                              >Delete</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        ) : activeTab === 'videoReviews' ? (
          <div>
            <h2 style={{ marginBottom: 24, fontSize: 'clamp(1.5rem, 2.5vw, 2.5rem)' }}>Video Reviews</h2>
            <form onSubmit={handleVideoFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16, width: '100%', maxWidth: 600, background: '#222', padding: 24, borderRadius: 12 }}>
              <h3 style={{ margin: 0 }}>{editingVideo ? 'Edit Video Review' : 'Upload New Video Review'}</h3>
              <label>
                Title:
                <input name="title" value={videoForm.title} onChange={handleVideoFormChange} style={{ padding: 8, borderRadius: 4, width: '100%' }} required />
              </label>
              <label>
                Description:
                <textarea name="description" value={videoForm.description} onChange={handleVideoFormChange} style={{ padding: 8, borderRadius: 4, width: '100%' }} rows={3} required />
              </label>
              <label>
                Order:
                <input name="order" type="number" min={1} value={videoForm.order} onChange={handleVideoFormChange} style={{ padding: 8, borderRadius: 4, width: 80 }} required />
              </label>
              <label>
                Video File:
                <input name="videoFile" type="file" accept="video/*" onChange={handleVideoFormChange} required={!editingVideo} />
              </label>
              <label>
                Thumbnail Image:
                <input name="thumbnailFile" type="file" accept="image/*" onChange={handleVideoFormChange} required={!editingVideo} />
              </label>
              <div style={{ display: 'flex', gap: 16 }}>
                <button type="submit" style={{ flex: 1, padding: 10, background: '#2867a4', color: '#fff', border: 'none', borderRadius: 4 }} disabled={videoFormLoading}>{editingVideo ? 'Update' : 'Submit'}</button>
                <button type="button" onClick={() => { setEditingVideo(null); setVideoForm({ title: '', description: '', order: videoReviews.length + 1, videoFile: null, thumbnailFile: null }); }} style={{ flex: 1, padding: 10, background: '#444', color: '#fff', border: 'none', borderRadius: 4 }}>Cancel</button>
              </div>
              {videoFormLoading && (
                <div style={{ marginTop: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span style={{ fontSize: 14, color: '#2867a4', fontWeight: 600 }}>
                      {uploadProgress < 100 ? 'Uploading...' : 'Upload Complete!'}
                    </span>
                    <span style={{ fontSize: 14, color: '#2867a4', fontWeight: 600 }}>
                      {Math.round(uploadProgress)}%
                    </span>
                  </div>
                  <div style={{ width: '100%', height: 8, background: '#444', borderRadius: 4, overflow: 'hidden' }}>
                    <div 
                      style={{ 
                        width: `${uploadProgress}%`, 
                        height: '100%', 
                        background: 'linear-gradient(90deg, #2867a4 0%, #4CB1EF 100%)', 
                        borderRadius: 4, 
                        transition: 'width 0.3s ease-in-out',
                        boxShadow: '0 0 8px rgba(40,103,164,0.3)'
                      }}
                    />
                  </div>
                </div>
              )}
            </form>
            <h3 style={{ margin: '32px 0 16px 0' }}>All Video Reviews</h3>
            {loadingVideoReviews ? (
              <div style={{ color: '#aaa', fontSize: 'clamp(1rem, 1.5vw, 1.2rem)' }}>Loading video reviews...</div>
            ) : videoReviews.length === 0 ? (
              <div style={{ color: '#aaa', fontSize: 'clamp(1rem, 1.5vw, 1.2rem)' }}>No video reviews found. Upload your first video review!</div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', background: '#222', color: '#fff', borderRadius: 8 }}>
                  <thead>
                    <tr style={{ background: '#2867a4', color: '#fff' }}>
                      <th style={{ padding: 12, borderRadius: '8px 0 0 0' }}>Thumbnail</th>
                      <th style={{ padding: 12 }}>Title</th>
                      <th style={{ padding: 12 }}>Order</th>
                      <th style={{ padding: 12 }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {videoReviews.sort((a, b) => a.order - b.order).map((video) => (
                      <tr key={video.id} style={{ borderBottom: '1px solid #333' }}>
                        <td style={{ padding: 10 }}>
                          {video.thumbnail ? (
                            <img src={typeof video.thumbnail === 'string' ? `/uploads/thumbnails/${video.thumbnail}` : ''} alt={video.title} style={{ width: 64, height: 36, objectFit: 'cover', borderRadius: 4, border: '1px solid #444' }} />
                          ) : (
                            <span style={{ color: '#bbb' }}>No thumbnail</span>
                          )}
                        </td>
                        <td style={{ padding: 10 }}>{video.title}</td>
                        <td style={{ padding: 10 }}>
                          <input
                            type="number"
                            value={video.order}
                            min={1}
                            onChange={e => handleOrderChange(video.id, Number(e.target.value))}
                            style={{ width: 48, padding: 4, borderRadius: 4, border: '1px solid #444', background: '#222', color: '#fff' }}
                          />
                        </td>
                        <td style={{ padding: 10 }}>
                          <button
                            style={{ background: '#2867a4', color: '#fff', border: 'none', borderRadius: 4, padding: '6px 14px', fontWeight: 600, cursor: 'pointer', marginRight: 8 }}
                            onClick={() => handleEditVideo(video)}
                          >Edit</button>
                          <button
                            style={{ background: '#c0392b', color: '#fff', border: 'none', borderRadius: 4, padding: '6px 14px', fontWeight: 600, cursor: 'pointer' }}
                            onClick={() => handleDeleteVideo(video.id)}
                          >Delete</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}

        {showDeleteModal && (
          <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
            <div style={{ background: '#222', color: '#fff', padding: 40, borderRadius: 16, minWidth: 320, boxShadow: '0 4px 32px rgba(40,103,164,0.15)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24 }}>
              <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 12 }}>Are you sure you want to delete this blog?</div>
              <div style={{ display: 'flex', gap: 24, marginTop: 8 }}>
                <button onClick={confirmDelete} style={{ background: '#c0392b', color: '#fff', border: 'none', borderRadius: 6, padding: '10px 28px', fontWeight: 700, fontSize: 16, cursor: 'pointer' }}>Delete</button>
                <button onClick={cancelDelete} style={{ background: '#444', color: '#fff', border: 'none', borderRadius: 6, padding: '10px 28px', fontWeight: 700, fontSize: 16, cursor: 'pointer' }}>Cancel</button>
              </div>
            </div>
          </div>
        )}
        {showDeleteReviewModal && (
          <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
            <div style={{ background: '#222', color: '#fff', padding: 40, borderRadius: 16, minWidth: 320, boxShadow: '0 4px 32px rgba(40,103,164,0.15)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24 }}>
              <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 12 }}>Are you sure you want to delete this review?</div>
              <div style={{ display: 'flex', gap: 24, marginTop: 8 }}>
                <button onClick={confirmDeleteReview} style={{ background: '#c0392b', color: '#fff', border: 'none', borderRadius: 6, padding: '10px 28px', fontWeight: 700, fontSize: 16, cursor: 'pointer' }} disabled={deletingReview}>Delete</button>
                <button onClick={cancelDeleteReview} style={{ background: '#444', color: '#fff', border: 'none', borderRadius: 6, padding: '10px 28px', fontWeight: 700, fontSize: 16, cursor: 'pointer' }} disabled={deletingReview}>Cancel</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard; 