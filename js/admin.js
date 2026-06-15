/**
 * Admin dashboard UI: tabs, auth, blog form toggle, modals, fake upload progress.
 */
(function () {

  var loginSection = document.getElementById('admin-login');
  var loginForm = document.getElementById('login-form');
  var loginError = document.getElementById('login-error');
  var forgotToggle = document.getElementById('forgot-toggle');
  var forgotForm = document.getElementById('forgot-form');
  var adminApp = document.getElementById('admin-app');
  var welcomeName = document.getElementById('admin-username');
  var btnLogout = document.getElementById('btn-logout');

  var tabs = document.querySelectorAll('.admin-tab');
  var panels = document.querySelectorAll('.admin-panel');

  var blogListView = document.getElementById('blog-list-view');
  var blogFormView = document.getElementById('blog-form-view');
  var btnNewBlog = document.getElementById('btn-new-blog');
  var blogFormCancel = document.getElementById('blog-form-cancel');
  var blogFormTitle = document.getElementById('blog-form-title');
  var blogList = document.getElementById('blog-list');
  var blogForm = document.getElementById('blog-form');
  var blogEditId = document.getElementById('blog-edit-id');
  var blogTemplateEditor = document.getElementById('blog-template-editor');
  var blogBlockForm = document.getElementById('blog-block-form');
  var blogBlockProjectId = document.getElementById('blog-block-project-id');
  var blogBlockProjectSelector = document.getElementById('blog-block-project-selector');
  var blogTemplateCurrent = document.getElementById('blog-template-current');
  var blogBlocksTbody = document.getElementById('blog-blocks-tbody');
  var caseTemplateForm = document.getElementById('case-template-form');
  var caseTemplateSlug = document.getElementById('case-template-slug');
  var caseTemplateEditor = document.getElementById('case-template-editor');
  var caseTemplateCurrent = document.getElementById('case-template-current');

  var reviewsListWrap = document.getElementById('reviews-list-wrap');
  var reviewFormWrap = document.getElementById('review-form-wrap');
  var reviewsTbody = document.getElementById('reviews-tbody');
  var reviewForm = document.getElementById('review-form');
  var reviewFormHeading = document.getElementById('review-form-heading');
  var reviewEditId = document.getElementById('review-edit-id');
  var btnNewReview = document.getElementById('btn-new-review');
  var reviewFormCancel = document.getElementById('review-form-cancel');
  var confirmDeleteReview = document.getElementById('confirm-delete-review');
  var reviewsApiTokenInput = document.getElementById('reviews-api-token');
  var trustedFoundersSettingsForm = document.getElementById('trusted-founders-settings-form');
  var trustedFoundersVideosForm = document.getElementById('trusted-founders-videos-form');
  var trustedFoundersSlotsTbody = document.getElementById('trusted-founders-slots-tbody');
  var teamIntroSettingsForm = document.getElementById('team-intro-settings-form');
  var teamIntroMemberForm = document.getElementById('team-intro-member-form');
  var teamIntroTbody = document.getElementById('team-intro-tbody');
  var teamPageMemberForm = document.getElementById('team-page-member-form');
  var teamPageTbody = document.getElementById('team-page-tbody');
  var teamPageEditWrap = document.getElementById('team-page-edit-wrap');
  var teamPageEditForm = document.getElementById('team-page-edit-form');
  var teamPageEditCancel = document.getElementById('team-page-edit-cancel');
  var footerThemeForm = document.getElementById('footer-theme-form');

  var pendingDeleteReviewId = null;
  var reviewsState = [];
  var teamIntroState = { settings: null, members: [] };
  var teamPageState = { members: [] };
  var worksProjectsState = [];
  var activeWorksProjectId = '';
  var CONFESSIONS_API_URL = './api/confessions.php';
  var TEAM_INTRO_API_URL = './api/team-intro.php';
  var TEAM_PAGE_API_URL = './api/team-page.php';
  var TRUSTED_FOUNDERS_API_URL = './api/trusted-founders.php';
  var WORKS_PROJECTS_API_URL = './api/works-projects.php';
  var CASE_TEMPLATE_API_URL = './api/case-study-admin.php';
  var FOOTER_THEME_API_URL = './api/footer-theme.php';
  var ADMIN_AUTH_API_URL = './api/admin-auth.php';

  var modalBlog = document.getElementById('modal-delete-blog');
  var modalReview = document.getElementById('modal-delete-review');
  var blockEditWrap = document.getElementById('block-edit-wrap');
  var blockEditForm = document.getElementById('block-edit-form');
  var blockEditCancel = document.getElementById('block-edit-cancel');

  function showDashboard(username) {
    if (welcomeName) welcomeName.textContent = username || 'Admin';
    loginSection.classList.add('is-hidden');
    adminApp.classList.add('is-visible');
    adminApp.removeAttribute('hidden');
    loadWorksProjectsFromApi();
    loadCaseTemplateSlugs();
    loadReviewsFromApi();
    loadTeamIntroFromApi();
    loadTeamPageFromApi();
    loadTrustedFoundersAdmin();
    loadFooterTheme();
  }

  function loadFooterTheme() {
    if (!footerThemeForm) return;
    fetch(FOOTER_THEME_API_URL, { credentials: 'same-origin' })
      .then(function (res) {
        if (!res.ok) throw new Error('Failed to load footer theme.');
        return res.json();
      })
      .then(function (data) {
        footerThemeForm.elements.gradient_start.value = data.gradient_start || '#000000';
        footerThemeForm.elements.gradient_end.value = data.gradient_end || '#000000';
        footerThemeForm.elements.glow_color.value = data.glow_color || '#1a1a1a';
        footerThemeForm.elements.surface_color.value = data.surface_color || '#141414';
        footerThemeForm.elements.text_color.value = data.text_color || '#e9f1ea';
      })
      .catch(function (err) {
        console.error(err);
      });
  }

  function truncate(str, len) {
    if (!str) return '';
    if (str.length <= len) return str;
    return str.slice(0, len - 1).trim() + '\u2026';
  }

  function renderReviewsTable() {
    if (!reviewsTbody) return;
    var items = Array.isArray(reviewsState) ? reviewsState : [];
    reviewsTbody.innerHTML = '';
    var i;
    for (i = 0; i < items.length; i++) {
      var it = items[i];
      var tr = document.createElement('tr');
      tr.innerHTML =
        '<td>' +
        escapeHtml(truncate(it.text, 72)) +
        '</td><td>' +
        escapeHtml(truncate(it.cite, 40)) +
        '</td><td>' +
        escapeHtml(it.variant === 'red' ? 'Red' : 'Cream') +
        '</td><td class="admin-table-actions">' +
        '<button type="button" class="admin-btn-edit" data-action="edit-review" data-review-id="' +
        escapeAttr(it.id) +
        '">Edit</button> ' +
        '<button type="button" class="admin-btn-danger" data-action="delete-review" data-review-id="' +
        escapeAttr(it.id) +
        '">Delete</button>' +
        '</td>';
      reviewsTbody.appendChild(tr);
    }
  }

  function getReviewApiToken() {
    return reviewsApiTokenInput ? reviewsApiTokenInput.value.trim() : '';
  }

  function loadReviewsFromApi() {
    fetch(CONFESSIONS_API_URL, { credentials: 'same-origin' })
      .then(function (res) {
        if (!res.ok) throw new Error('Failed to load confessions.');
        return res.json();
      })
      .then(function (items) {
        reviewsState = Array.isArray(items) ? items : [];
        renderReviewsTable();
      })
      .catch(function (err) {
        console.error(err);
        reviewsState = [];
        renderReviewsTable();
      });
  }

  function escapeHtml(s) {
    var d = document.createElement('div');
    d.textContent = s;
    return d.innerHTML;
  }

  function escapeAttr(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;');
  }

  function resetBlogEditor() {
    activeWorksProjectId = '';
    if (blogForm) blogForm.reset();
    if (blogEditId) blogEditId.value = '';
    setBlogManagementMode('project');
    if (blogTemplateEditor) blogTemplateEditor.classList.add('is-hidden');
    if (blogBlockProjectId) blogBlockProjectId.value = '';
    if (blogBlockProjectSelector) blogBlockProjectSelector.value = '';
    if (blogTemplateCurrent) blogTemplateCurrent.textContent = 'Select a project to edit template media.';
    if (caseTemplateCurrent) caseTemplateCurrent.textContent = 'Select a project to edit case-study template fields.';
    if (blogBlocksTbody) blogBlocksTbody.innerHTML = '';
  }

  function setBlogManagementMode(mode) {
    var isTemplate = mode === 'template';
    if (blogForm) blogForm.classList.toggle('is-hidden', isTemplate);
    if (blogTemplateEditor) blogTemplateEditor.classList.toggle('is-hidden', !isTemplate);
    if (caseTemplateEditor) caseTemplateEditor.classList.toggle('is-hidden', !isTemplate);
  }

  function renderWorksProjectsList() {
    if (!blogList) return;
    var allItems = Array.isArray(worksProjectsState) ? worksProjectsState : [];
    var searchEl = document.getElementById('blog-search');
    var needle = searchEl ? searchEl.value.trim().toLowerCase() : '';
    var filteredItems = needle
      ? allItems.filter(function (it) {
          return (it.title + ' ' + it.slug + ' ' + (it.industry || '') + ' ' + (it.categories || '')).toLowerCase().indexOf(needle) !== -1;
        })
      : allItems;
    blogList.innerHTML = '';
    var i;
    for (i = 0; i < filteredItems.length; i++) {
      var it = filteredItems[i];
      var isFirst = i === 0;
      var isLast = i === filteredItems.length - 1;
      var mediaPreview = it.main_media_type === 'video'
        ? '<video src="' + escapeAttr(it.main_media_url || '') + '" muted playsinline preload="metadata" style="width:120px;height:80px;object-fit:cover;border-radius:4px;background:#000;"></video>'
        : '<img src="' + escapeAttr(it.main_media_url || '') + '" alt="" width="120" height="80" style="object-fit:cover;border-radius:4px;background:#000;" />';
      var node = document.createElement('article');
      node.className = 'admin-blog-card';
      node.innerHTML =
        mediaPreview +
        '<div class="admin-blog-card-body">' +
        '<h3>' + escapeHtml(it.title || '') + '</h3>' +
        '<p class="admin-blog-meta">Slug: ' + escapeHtml(it.slug || '') + ' · Industry: ' + escapeHtml(it.industry || 'all') + '</p>' +
        '<p class="admin-blog-meta">Categories: ' + escapeHtml(it.categories || '—') + '</p>' +
        '<p class="admin-blog-excerpt">' + escapeHtml(truncate(it.summary || '', 140)) + '</p>' +
        '</div>' +
        '<div class="admin-blog-actions">' +
        '<button type="button" class="admin-btn-edit" style="padding:2px 6px;font-size:13px;" data-action="move-works-up" data-project-id="' + escapeAttr(it.id) + '"' + (isFirst ? ' disabled' : '') + '>▲</button> ' +
        '<button type="button" class="admin-btn-edit" style="padding:2px 6px;font-size:13px;" data-action="move-works-down" data-project-id="' + escapeAttr(it.id) + '"' + (isLast ? ' disabled' : '') + '>▼</button> ' +
        '<button type="button" class="admin-btn-edit" data-action="edit-blog" data-project-id="' + escapeAttr(it.id) + '">Edit</button>' +
        '<button type="button" class="admin-btn-edit" data-action="template-blog" data-project-id="' + escapeAttr(it.id) + '">Template</button>' +
        '<button type="button" class="admin-btn-danger" data-action="delete-blog" data-project-id="' + escapeAttr(it.id) + '">Delete</button>' +
        '</div>';
      blogList.appendChild(node);
    }
    if (!filteredItems.length) {
      blogList.innerHTML = '<p class="admin-placeholder">No projects found.</p>';
    }
  }

  function loadWorksProjectsFromApi() {
    fetch(WORKS_PROJECTS_API_URL + '?admin=1', { credentials: 'same-origin' })
      .then(function (res) {
        if (!res.ok) throw new Error('Failed to load works projects.');
        return res.json();
      })
      .then(function (items) {
        worksProjectsState = Array.isArray(items) ? items : [];
        renderWorksProjectsList();
        renderTemplateProjectSelector();
      })
      .catch(function (err) {
        console.error(err);
        worksProjectsState = [];
        renderWorksProjectsList();
        renderTemplateProjectSelector();
      });
  }

  function renderTemplateProjectSelector() {
    if (!blogBlockProjectSelector) return;
    blogBlockProjectSelector.innerHTML = '';
    var empty = document.createElement('option');
    empty.value = '';
    empty.textContent = 'Select project...';
    blogBlockProjectSelector.appendChild(empty);
    var list = Array.isArray(worksProjectsState) ? worksProjectsState : [];
    var i;
    for (i = 0; i < list.length; i++) {
      var it = list[i];
      var opt = document.createElement('option');
      opt.value = String(it.id || '');
      opt.textContent = String(it.title || it.slug || 'Project') + ' (' + String(it.slug || '') + ')';
      blogBlockProjectSelector.appendChild(opt);
    }
    if (activeWorksProjectId) {
      blogBlockProjectSelector.value = activeWorksProjectId;
    }
  }

  function openBlogTemplateEditor(projectId) {
    activeWorksProjectId = String(projectId || '');
    setBlogManagementMode('template');
    if (blogBlockProjectId) blogBlockProjectId.value = activeWorksProjectId;
    renderTemplateProjectSelector();
    if (blogBlockProjectSelector) blogBlockProjectSelector.value = activeWorksProjectId;
    var slug = getWorksSlugById(activeWorksProjectId);
    var title = '';
    var list = Array.isArray(worksProjectsState) ? worksProjectsState : [];
    var i;
    for (i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(activeWorksProjectId)) {
        title = String(list[i].title || '');
        break;
      }
    }
    if (blogTemplateCurrent) {
      blogTemplateCurrent.textContent = activeWorksProjectId
        ? 'Currently editing: ' + (title || 'Project') + ' (' + slug + ')'
        : 'Select a project to edit template media.';
    }
    if (caseTemplateCurrent) {
      caseTemplateCurrent.textContent = activeWorksProjectId
        ? 'Currently editing: ' + (title || 'Project') + ' (' + slug + ')'
        : 'Select a project to edit case-study template fields.';
    }
    if (caseTemplateSlug && slug) {
      caseTemplateSlug.value = slug;
      loadCaseTemplateBySlug(slug);
    }
    fetch(WORKS_PROJECTS_API_URL + '?admin=1&slug=' + encodeURIComponent(slug), { credentials: 'same-origin' })
      .then(function (res) {
        if (!res.ok) throw new Error('Could not load project template blocks.');
        return res.json();
      })
      .then(function (project) {
        var blocks = Array.isArray(project && project.blocks) ? project.blocks : [];
        renderWorksBlocks(blocks);
      })
      .catch(function (err) {
        console.error(err);
        if (blogBlocksTbody) blogBlocksTbody.innerHTML = '';
      });
  }

  function getWorksSlugById(id) {
    var list = Array.isArray(worksProjectsState) ? worksProjectsState : [];
    var i;
    for (i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(id)) return String(list[i].slug || '');
    }
    return '';
  }

  function renderWorksBlocks(blocks) {
    if (!blogBlocksTbody) return;
    blogBlocksTbody.innerHTML = '';
    var list = Array.isArray(blocks) ? blocks : [];
    var i;
    for (i = 0; i < list.length; i++) {
      var b = list[i];
      var tr = document.createElement('tr');
      tr.innerHTML =
        '<td>' + escapeHtml(b.media_type || '') + '</td>' +
        '<td>' + escapeHtml(b.layout_type || '') + '</td>' +
        '<td>' + escapeHtml(truncate(b.caption || '', 60)) + '</td>' +
        '<td>' + escapeHtml(String(b.sort_order || 0)) + '</td>' +
        '<td class="admin-table-actions">' +
        '<button type="button" class="admin-btn-edit" data-action="edit-blog-block" data-block-id="' + escapeAttr(b.id) + '" data-layout="' + escapeAttr(b.layout_type || 'short') + '" data-media-type="' + escapeAttr(b.media_type || 'image') + '" data-caption="' + escapeAttr(b.caption || '') + '" data-sort-order="' + escapeAttr(String(b.sort_order || 0)) + '">Edit</button> ' +
        '<button type="button" class="admin-btn-danger" data-action="delete-blog-block" data-block-id="' + escapeAttr(b.id) + '">Delete</button>' +
        '</td>';
      blogBlocksTbody.appendChild(tr);
    }
  }

  function loadCaseTemplateSlugs() {
    if (!caseTemplateSlug) return;
    fetch(CASE_TEMPLATE_API_URL, { credentials: 'same-origin' })
      .then(function (res) {
        if (!res.ok) throw new Error('Could not load case study slugs.');
        return res.json();
      })
      .then(function (rows) {
        var list = Array.isArray(rows) ? rows : [];
        caseTemplateSlug.innerHTML = '';
        var i;
        for (i = 0; i < list.length; i++) {
          var r = list[i];
          var opt = document.createElement('option');
          opt.value = String(r.slug || '');
          opt.textContent = (r.title ? String(r.title) + ' (' : '') + String(r.slug || '') + (r.title ? ')' : '');
          caseTemplateSlug.appendChild(opt);
        }
        if (caseTemplateSlug.value) {
          loadCaseTemplateBySlug(caseTemplateSlug.value);
        }
      })
      .catch(function (err) {
        console.error(err);
      });
  }

  function loadCaseTemplateBySlug(slug) {
    if (!caseTemplateForm || !slug) return;
    fetch(CASE_TEMPLATE_API_URL + '?slug=' + encodeURIComponent(slug), { credentials: 'same-origin' })
      .then(function (res) {
        if (!res.ok) throw new Error('Could not load template fields.');
        return res.json();
      })
      .then(function (d) {
        caseTemplateForm.elements.slug.value = d.slug || slug;
        caseTemplateForm.elements.title.value = d.title || '';
        caseTemplateForm.elements.year.value = d.year != null ? String(d.year) : '';
        caseTemplateForm.elements.industry.value = d.industry || '';
        caseTemplateForm.elements.hero_color.value = d.hero_color || '#0a0a0a';
        caseTemplateForm.elements.tagline.value = d.tagline || '';
        if (caseTemplateForm.elements.hero_intro) {
          caseTemplateForm.elements.hero_intro.value = d.hero_intro != null ? String(d.hero_intro) : '';
        }
        caseTemplateForm.elements.promo_badge.value = d.promo_badge || '';
        caseTemplateForm.elements.promo_kicker.value = d.promo_kicker || '';
        caseTemplateForm.elements.promo_video_poster_url.value = d.promo_video_poster_url || '';
        if (caseTemplateForm.elements.launch_project_url) {
          caseTemplateForm.elements.launch_project_url.value = d.launch_project_url || '';
        }
        if (caseTemplateForm.elements.launch_project_label) {
          caseTemplateForm.elements.launch_project_label.value = d.launch_project_label || '';
        }
        if (caseTemplateForm.elements.book_call_url) {
          caseTemplateForm.elements.book_call_url.value = d.book_call_url || '';
        }
        caseTemplateForm.elements.case_study_video_title.value = d.case_study_video_title || '';
        caseTemplateForm.elements.case_study_video_title_color.value = d.case_study_video_title_color || '#ffffff';
        caseTemplateForm.elements.promo_overlay_label.value = d.promo_overlay_label || '';
        caseTemplateForm.elements.promo_video_url.value = d.promo_video_url || '';
        caseTemplateForm.elements.post_video_heading.value = d.post_video_heading || '';
        caseTemplateForm.elements.post_video_description.value = d.post_video_description || '';
      })
      .catch(function (err) {
        console.error(err);
      });
  }

  function renderTeamIntroTable() {
    if (!teamIntroTbody) return;
    var items = Array.isArray(teamIntroState.members) ? teamIntroState.members : [];
    teamIntroTbody.innerHTML = '';
    var i;
    for (i = 0; i < items.length; i++) {
      var it = items[i];
      var isFirst = i === 0;
      var isLast = i === items.length - 1;
      var tr = document.createElement('tr');
      var statusLabel = Number(it.is_active) === 0 ? 'Hidden' : 'Visible';
      var profileDisplay = it.profile_url ? '<a href="' + escapeAttr(it.profile_url) + '" target="_blank" rel="noopener" style="word-break:break-all;">' + escapeHtml(truncate(it.profile_url, 40)) + '</a>' : '<span style="opacity:0.4;">—</span>';
      tr.innerHTML =
        '<td><img src="' +
        escapeAttr(it.image_url || '') +
        '" alt="" width="52" height="68" style="object-fit:cover;border-radius:8px;" /></td>' +
        '<td>' +
        escapeHtml(truncate(it.member_name || '', 50)) +
        '</td><td>' +
        escapeHtml(truncate(it.member_role || '', 50)) +
        '</td><td>' +
        profileDisplay +
        '</td><td style="white-space:nowrap;">' +
        '<button type="button" class="admin-btn-edit" style="padding:2px 6px;font-size:13px;" data-action="move-team-member-up" data-member-id="' + escapeAttr(it.id) + '"' + (isFirst ? ' disabled' : '') + '>▲</button>' +
        ' <button type="button" class="admin-btn-edit" style="padding:2px 6px;font-size:13px;" data-action="move-team-member-down" data-member-id="' + escapeAttr(it.id) + '"' + (isLast ? ' disabled' : '') + '>▼</button>' +
        '</td><td>' +
        escapeHtml(statusLabel) +
        '</td><td class="admin-table-actions">' +
        '<button type="button" class="admin-btn-edit" data-action="edit-team-member" data-member-id="' +
        escapeAttr(it.id) +
        '">Edit</button> ' +
        '<button type="button" class="admin-btn-edit" data-action="toggle-team-member" data-member-id="' +
        escapeAttr(it.id) +
        '">' +
        (Number(it.is_active) === 0 ? 'Show' : 'Hide') +
        '</button> ' +
        '<button type="button" class="admin-btn-danger" data-action="delete-team-member" data-member-id="' +
        escapeAttr(it.id) +
        '">Delete</button>' +
        '</td>';
      teamIntroTbody.appendChild(tr);
    }
  }

  function renderTeamPageTable() {
    if (!teamPageTbody) return;
    var items = Array.isArray(teamPageState.members) ? teamPageState.members : [];
    teamPageTbody.innerHTML = '';
    if (!items.length) {
      var empty = document.createElement('tr');
      empty.innerHTML = '<td colspan="6" style="text-align:center;opacity:0.5;padding:24px;">No members yet — add one above.</td>';
      teamPageTbody.appendChild(empty);
      return;
    }
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var isFirst = i === 0;
      var isLast = i === items.length - 1;
      var tr = document.createElement('tr');
      var linkBadge = isFirst
        ? '<span style="font-size:11px;background:#1a6e3c;color:#fff;padding:2px 6px;border-radius:4px;margin-left:4px;">→ /team/aubi</span>'
        : '<span style="font-size:11px;opacity:0.4;">no link</span>';
      tr.innerHTML =
        '<td><img src="' + escapeAttr(it.image_url || '') + '" alt="" width="52" height="68" style="object-fit:cover;border-radius:8px;" /></td>' +
        '<td>' + escapeHtml(truncate(it.member_name || '', 50)) + ' ' + linkBadge + '</td>' +
        '<td>' + escapeHtml(truncate(it.member_role || '', 50)) + '</td>' +
        '<td style="white-space:nowrap;">' +
          '<button type="button" class="admin-btn-edit" style="padding:2px 6px;font-size:13px;" data-action="move-team-page-up" data-member-id="' + escapeAttr(it.id) + '"' + (isFirst ? ' disabled' : '') + '>▲</button>' +
          ' <button type="button" class="admin-btn-edit" style="padding:2px 6px;font-size:13px;" data-action="move-team-page-down" data-member-id="' + escapeAttr(it.id) + '"' + (isLast ? ' disabled' : '') + '>▼</button>' +
        '</td>' +
        '<td>' + escapeHtml(Number(it.is_active) === 0 ? 'Hidden' : 'Visible') + '</td>' +
        '<td class="admin-table-actions">' +
          '<button type="button" class="admin-btn-edit" data-action="edit-team-page-member" data-member-id="' + escapeAttr(it.id) + '">Edit</button> ' +
          '<button type="button" class="admin-btn-edit" data-action="toggle-team-page-member" data-member-id="' + escapeAttr(it.id) + '">' + (Number(it.is_active) === 0 ? 'Show' : 'Hide') + '</button> ' +
          '<button type="button" class="admin-btn-danger" data-action="delete-team-page-member" data-member-id="' + escapeAttr(it.id) + '">Delete</button>' +
        '</td>';
      teamPageTbody.appendChild(tr);
    }
  }

  function loadTeamPageFromApi() {
    if (!teamPageTbody) return;
    fetch(TEAM_PAGE_API_URL, { credentials: 'same-origin' })
      .then(function (res) {
        if (!res.ok) throw new Error('Failed to load team page data.');
        return res.json();
      })
      .then(function (payload) {
        teamPageState.members = Array.isArray(payload && payload.members) ? payload.members : [];
        renderTeamPageTable();
      })
      .catch(function () {
        teamPageState = { members: [] };
        renderTeamPageTable();
      });
  }

  var TRUSTED_FOUNDERS_DEFAULT_URLS = [
    './media/showreel-120fps.mp4',
    './media/buisnessmeeting.mp4',
    './media/showreel-120fps.mp4',
    './media/buisnessmeeting.mp4',
    './media/showreel-120fps.mp4',
    './media/buisnessmeeting.mp4',
    './media/showreel-120fps.mp4',
  ];

  function renderTrustedFoundersSlots(videos) {
    if (!trustedFoundersSlotsTbody) return;
    var bySlot = {};
    var i;
    for (i = 0; i < (videos || []).length; i++) {
      var v = videos[i];
      var s = Number(v.slot);
      if (s >= 1 && s <= 7) bySlot[s] = v.video_url || '';
    }
    trustedFoundersSlotsTbody.innerHTML = '';
    for (i = 1; i <= 7; i++) {
      var url = bySlot[i] || TRUSTED_FOUNDERS_DEFAULT_URLS[i - 1] || '';
      var tr = document.createElement('tr');
      var centerHint = i === 4 ? ' <span style="opacity:0.6;font-size:11px;">(center)</span>' : '';
      tr.innerHTML =
        '<td><strong>' +
        i +
        '</strong>' +
        centerHint +
        '</td>' +
        '<td><input type="text" name="video_url_' +
        i +
        '" value="' +
        escapeAttr(url) +
        '" placeholder="./media/… or https://…" style="width:100%;min-width:220px;" /></td>' +
        '<td><input type="file" name="video_file_' +
        i +
        '" accept="video/mp4,video/webm,video/quicktime" /></td>';
      trustedFoundersSlotsTbody.appendChild(tr);
    }
  }

  function loadTrustedFoundersAdmin() {
    if (!trustedFoundersSettingsForm && !trustedFoundersSlotsTbody) return;
    fetch(TRUSTED_FOUNDERS_API_URL, { credentials: 'same-origin' })
      .then(function (res) {
        if (!res.ok) throw new Error('Failed to load Trust by Founders data.');
        return res.json();
      })
      .then(function (data) {
        var settings = data && data.settings ? data.settings : {};
        var videos = Array.isArray(data && data.videos) ? data.videos : [];
        if (trustedFoundersSettingsForm && trustedFoundersSettingsForm.elements.main_title) {
          trustedFoundersSettingsForm.elements.main_title.value = settings.main_title || '';
          trustedFoundersSettingsForm.elements.stat_line.value = settings.stat_line || '';
        }
        renderTrustedFoundersSlots(videos);
      })
      .catch(function (err) {
        console.error(err);
        renderTrustedFoundersSlots([]);
      });
  }

  function loadTeamIntroFromApi() {
    fetch(TEAM_INTRO_API_URL, { credentials: 'same-origin' })
      .then(function (res) {
        if (!res.ok) throw new Error('Failed to load team intro data.');
        return res.json();
      })
      .then(function (payload) {
        var settings = payload && payload.settings ? payload.settings : {};
        teamIntroState.settings = settings;
        teamIntroState.members = Array.isArray(payload && payload.members) ? payload.members : [];
        renderTeamIntroTable();
        if (!teamIntroSettingsForm) return;
        if (teamIntroSettingsForm.elements.eyebrow) teamIntroSettingsForm.elements.eyebrow.value = settings.eyebrow || '';
        if (teamIntroSettingsForm.elements.headline_line_1) teamIntroSettingsForm.elements.headline_line_1.value = settings.headline_line_1 || '';
        if (teamIntroSettingsForm.elements.headline_line_2) teamIntroSettingsForm.elements.headline_line_2.value = settings.headline_line_2 || '';
        if (teamIntroSettingsForm.elements.cta_label) teamIntroSettingsForm.elements.cta_label.value = settings.cta_label || '';
        if (teamIntroSettingsForm.elements.cta_href) teamIntroSettingsForm.elements.cta_href.value = settings.cta_href || '';
      })
      .catch(function (err) {
        console.error(err);
        teamIntroState = { settings: null, members: [] };
        renderTeamIntroTable();
      });
  }

  function resetReviewForm() {
    if (!reviewForm) return;
    reviewForm.reset();
    if (reviewEditId) reviewEditId.value = '';
    if (reviewFormHeading) reviewFormHeading.textContent = 'New confession';
  }

  function showLogin() {
    adminApp.classList.remove('is-visible');
    adminApp.setAttribute('hidden', '');
    loginSection.classList.remove('is-hidden');
    if (loginError) {
      loginError.classList.add('is-hidden');
      loginError.textContent = '';
    }
    if (forgotForm) forgotForm.classList.add('is-hidden');
  }

  function showLoginError(msg) {
    if (!loginError) return;
    loginError.textContent = msg || 'Login failed.';
    loginError.classList.remove('is-hidden');
  }

  if (loginForm) {
    loginForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var user = document.getElementById('login-user');
      var pass = document.getElementById('login-pass');
      if (!user.value.trim() || !pass.value) {
        showLoginError('Please enter username and password.');
        return;
      }
      fetch(ADMIN_AUTH_API_URL, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: user.value.trim(),
          password: pass.value,
        }),
      })
        .then(function (res) {
          if (!res.ok) {
            return res.json().then(function (j) {
              throw new Error(j.error || 'Login failed.');
            });
          }
          return res.json();
        })
        .then(function (data) {
          if (loginError) {
            loginError.classList.add('is-hidden');
            loginError.textContent = '';
          }
          showDashboard((data && data.username) || user.value.trim());
          loginForm.reset();
        })
        .catch(function (err) {
          showLoginError(err.message || 'Login failed.');
        });
    });
  }

  if (forgotToggle && forgotForm) {
    forgotToggle.addEventListener('click', function () {
      forgotForm.classList.toggle('is-hidden');
    });
  }

  if (forgotForm) {
    forgotForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var recoveryCode = forgotForm.querySelector('[name="recovery_code"]');
      var newUsername = forgotForm.querySelector('[name="new_username"]');
      var newPassword = forgotForm.querySelector('[name="new_password"]');
      if (!recoveryCode || !newUsername || !newPassword) return;
      if (!recoveryCode.value.trim() || !newUsername.value.trim() || !newPassword.value) {
        showLoginError('Recovery code, new username, and new password are required.');
        return;
      }

      fetch(ADMIN_AUTH_API_URL, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'forgot-reset',
          recovery_code: recoveryCode.value.trim(),
          new_username: newUsername.value.trim(),
          new_password: newPassword.value,
        }),
      })
        .then(function (res) {
          return res.json().then(function (j) {
            if (!res.ok) throw new Error((j && j.error) || 'Reset failed.');
            return j;
          });
        })
        .then(function () {
          forgotForm.reset();
          forgotForm.classList.add('is-hidden');
          showLoginError('Login reset successful. Please login with new credentials.');
        })
        .catch(function (err) {
          showLoginError(err.message || 'Could not reset login.');
        });
    });
  }

  if (btnLogout) {
    btnLogout.addEventListener('click', function () {
      fetch(ADMIN_AUTH_API_URL, {
        method: 'DELETE',
        credentials: 'same-origin',
      }).finally(function () {
        showLogin();
        if (loginForm) loginForm.reset();
      });
    });
  }

  function activateTab(name) {
    tabs.forEach(function (t) {
      var active = t.getAttribute('data-tab') === name;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    panels.forEach(function (p) {
      var id = p.id.replace('panel-', '');
      var active = id === name;
      p.classList.toggle('is-active', active);
      p.hidden = !active;
    });
  }

  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      activateTab(tab.getAttribute('data-tab'));
    });
  });

  if (btnNewBlog && blogListView && blogFormView) {
    btnNewBlog.addEventListener('click', function () {
      resetBlogEditor();
      setBlogManagementMode('project');
      blogListView.classList.add('is-hidden');
      blogFormView.classList.remove('is-hidden');
      if (blogFormTitle) blogFormTitle.textContent = 'Create New Work Project';
    });
  }

  if (blogFormCancel && blogListView && blogFormView) {
    blogFormCancel.addEventListener('click', function () {
      resetBlogEditor();
      setBlogManagementMode('project');
      blogFormView.classList.add('is-hidden');
      blogListView.classList.remove('is-hidden');
    });
  }

  if (blogForm) {
    blogForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(blogForm);
      var editId = blogEditId ? blogEditId.value.trim() : '';
      if (editId) {
        fd.append('action', 'update-project');
        fd.append('id', editId);
        fetch(WORKS_PROJECTS_API_URL, {
          method: 'POST',
          credentials: 'same-origin',
          body: fd,
        })
          .then(function (res) {
            return res.json().then(function (j) {
              if (!res.ok) throw new Error((j && j.error) || 'Could not update project.');
              return j;
            });
          })
          .then(function () {
            loadWorksProjectsFromApi();
            alert('Project updated.');
          })
          .catch(function (err) {
            alert(err.message || 'Could not update project.');
          });
        return;
      }
      fd.append('action', 'create-project');
      fetch(WORKS_PROJECTS_API_URL, {
        method: 'POST',
        credentials: 'same-origin',
        body: fd,
      })
        .then(function (res) {
          return res.json().then(function (j) {
            if (!res.ok) throw new Error((j && j.error) || 'Could not create project.');
            return j;
          });
        })
        .then(function () {
          resetBlogEditor();
          blogFormView.classList.add('is-hidden');
          blogListView.classList.remove('is-hidden');
          loadWorksProjectsFromApi();
          alert('Project created.');
        })
        .catch(function (err) {
          alert(err.message || 'Could not create project.');
        });
    });
  }

  if (blogBlockForm) {
    blogBlockForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var fromSelect =
        blogBlockProjectSelector && String(blogBlockProjectSelector.value || '').trim();
      var fromActive = String(activeWorksProjectId || '').trim();
      var pid = fromSelect || fromActive;
      if (!pid) {
        alert('Please select which project/case study this media belongs to (dropdown: Case study / project).');
        return;
      }
      activeWorksProjectId = pid;
      if (blogBlockProjectId) blogBlockProjectId.value = pid;
      if (blogBlockProjectSelector) blogBlockProjectSelector.value = pid;
      var fd = new FormData(blogBlockForm);
      fd.append('action', 'add-block');
      fetch(WORKS_PROJECTS_API_URL, {
        method: 'POST',
        credentials: 'same-origin',
        body: fd,
      })
        .then(function (res) {
          return res.json().then(function (j) {
            if (!res.ok) throw new Error((j && j.error) || 'Could not add media block.');
            return j;
          });
        })
        .then(function () {
          blogBlockForm.reset();
          openBlogTemplateEditor(activeWorksProjectId);
        })
        .catch(function (err) {
          alert(err.message || 'Could not add media block.');
        });
    });
  }

  if (blogBlockProjectSelector) {
    blogBlockProjectSelector.addEventListener('change', function () {
      var nextId = String(blogBlockProjectSelector.value || '');
      if (!nextId) return;
      openBlogTemplateEditor(nextId);
    });
  }

  if (caseTemplateSlug) {
    caseTemplateSlug.addEventListener('change', function () {
      if (caseTemplateCurrent) {
        var selectedText = caseTemplateSlug.options[caseTemplateSlug.selectedIndex]
          ? caseTemplateSlug.options[caseTemplateSlug.selectedIndex].textContent
          : caseTemplateSlug.value;
        caseTemplateCurrent.textContent = caseTemplateSlug.value
          ? 'Currently editing: ' + selectedText
          : 'Select a project to edit case-study template fields.';
      }
      loadCaseTemplateBySlug(caseTemplateSlug.value);
    });
  }

  if (caseTemplateForm) {
    caseTemplateForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var payload = {
        slug: caseTemplateForm.elements.slug.value || '',
        title: caseTemplateForm.elements.title.value || '',
        year: Number(caseTemplateForm.elements.year.value || 0),
        industry: caseTemplateForm.elements.industry.value || '',
        hero_color: caseTemplateForm.elements.hero_color.value || '#0a0a0a',
        tagline: caseTemplateForm.elements.tagline.value || '',
        hero_intro: caseTemplateForm.elements.hero_intro ? caseTemplateForm.elements.hero_intro.value || '' : '',
        promo_badge: caseTemplateForm.elements.promo_badge.value || '',
        promo_kicker: caseTemplateForm.elements.promo_kicker.value || '',
        promo_video_poster_url: caseTemplateForm.elements.promo_video_poster_url.value || '',
        launch_project_url: caseTemplateForm.elements.launch_project_url
          ? caseTemplateForm.elements.launch_project_url.value || ''
          : '',
        launch_project_label: caseTemplateForm.elements.launch_project_label
          ? caseTemplateForm.elements.launch_project_label.value || ''
          : '',
        book_call_url: caseTemplateForm.elements.book_call_url ? caseTemplateForm.elements.book_call_url.value || '' : '',
        case_study_video_title: caseTemplateForm.elements.case_study_video_title.value || '',
        case_study_video_title_color: caseTemplateForm.elements.case_study_video_title_color.value || '#ffffff',
        promo_overlay_label: caseTemplateForm.elements.promo_overlay_label.value || '',
        promo_video_url: caseTemplateForm.elements.promo_video_url.value || '',
        post_video_heading: caseTemplateForm.elements.post_video_heading.value || '',
        post_video_description: caseTemplateForm.elements.post_video_description.value || '',
      };
      fetch(CASE_TEMPLATE_API_URL, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
        .then(function (res) {
          return res.text().then(function (text) {
            var j = null;
            try {
              j = text ? JSON.parse(text) : null;
            } catch (parseErr) {
              throw new Error(
                'Server did not return JSON (often a PHP error). Check api/case-study-admin.php and Apache/PHP error log.'
              );
            }
            if (!res.ok) {
              var msg = (j && j.error) || 'Could not save template fields.';
              if (j && j.detail) msg += '\n\n' + j.detail;
              throw new Error(msg);
            }
            return j;
          });
        })
        .then(function () {
          alert('Case study template fields saved.');
        })
        .catch(function (err) {
          alert(err.message || 'Could not save template fields.');
        });
    });
  }

  var blogSearch = document.getElementById('blog-search');
  if (blogSearch) {
    blogSearch.addEventListener('input', renderWorksProjectsList);
  }

  if (btnNewReview && reviewFormWrap) {
    btnNewReview.addEventListener('click', function () {
      resetReviewForm();
      reviewFormWrap.classList.remove('is-hidden');
    });
  }

  if (reviewFormCancel && reviewFormWrap) {
    reviewFormCancel.addEventListener('click', function () {
      reviewFormWrap.classList.add('is-hidden');
      resetReviewForm();
    });
  }

  if (reviewForm) {
    reviewForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = reviewForm.querySelector('[name="text"]');
      var cite = reviewForm.querySelector('[name="cite"]');
      var variant = reviewForm.querySelector('[name="variant"]');
      if (!text || !cite || !text.value.trim() || !cite.value.trim()) return;
      var editId = reviewEditId && reviewEditId.value;
      var entry = {
        id: editId || '',
        text: text.value.trim(),
        cite: cite.value.trim(),
        variant: variant && variant.value === 'red' ? 'red' : 'cream',
      };
      var token = getReviewApiToken();
      var method = editId ? 'PUT' : 'POST';
      var headers = {
        'Content-Type': 'application/json',
      };
      if (token) headers.Authorization = 'Bearer ' + token;
      fetch(CONFESSIONS_API_URL, {
        method: method,
        credentials: 'same-origin',
        headers: headers,
        body: JSON.stringify(entry),
      })
        .then(function (res) {
          if (!res.ok) return res.json().then(function (j) { throw new Error(j.error || 'Save failed'); });
          return res.json();
        })
        .then(function () {
          reviewFormWrap.classList.add('is-hidden');
          resetReviewForm();
          loadReviewsFromApi();
        })
        .catch(function (err) {
          alert(err.message || 'Could not save confession.');
        });
    });
  }

  if (trustedFoundersSettingsForm) {
    trustedFoundersSettingsForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(trustedFoundersSettingsForm);
      fd.append('action', 'settings');
      fetch(TRUSTED_FOUNDERS_API_URL, {
        method: 'POST',
        credentials: 'same-origin',
        body: fd,
      })
        .then(function (res) {
          if (!res.ok) return res.json().then(function (j) { throw new Error(j.error || 'Could not save.'); });
          return res.json();
        })
        .then(function () {
          loadTrustedFoundersAdmin();
          alert('Trust by Founders title saved.');
        })
        .catch(function (err) {
          alert(err.message || 'Could not save title.');
        });
    });
  }

  if (trustedFoundersVideosForm) {
    trustedFoundersVideosForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(trustedFoundersVideosForm);
      if (!fd.get('action')) fd.append('action', 'save_videos');
      fetch(TRUSTED_FOUNDERS_API_URL, {
        method: 'POST',
        credentials: 'same-origin',
        body: fd,
      })
        .then(function (res) {
          if (!res.ok) return res.json().then(function (j) { throw new Error(j.error || 'Could not save videos.'); });
          return res.json();
        })
        .then(function () {
          loadTrustedFoundersAdmin();
          alert('Videos saved.');
        })
        .catch(function (err) {
          alert(err.message || 'Could not save videos.');
        });
    });
  }

  if (teamIntroSettingsForm) {
    teamIntroSettingsForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(teamIntroSettingsForm);
      fd.append('action', 'settings');
      fetch(TEAM_INTRO_API_URL, {
        method: 'POST',
        credentials: 'same-origin',
        body: fd,
      })
        .then(function (res) {
          if (!res.ok) return res.json().then(function (j) { throw new Error(j.error || 'Could not save settings.'); });
          return res.json();
        })
        .then(function () {
          loadTeamIntroFromApi();
          alert('Team intro text saved.');
        })
        .catch(function (err) {
          alert(err.message || 'Could not save team intro text.');
        });
    });
  }

  if (teamIntroMemberForm) {
    teamIntroMemberForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(teamIntroMemberForm);
      fd.append('action', 'member');
      fetch(TEAM_INTRO_API_URL, {
        method: 'POST',
        credentials: 'same-origin',
        body: fd,
      })
        .then(function (res) {
          if (!res.ok) return res.json().then(function (j) { throw new Error(j.error || 'Could not upload member.'); });
          return res.json();
        })
        .then(function () {
          teamIntroMemberForm.reset();
          loadTeamIntroFromApi();
        })
        .catch(function (err) {
          alert(err.message || 'Could not upload member.');
        });
    });
  }

  if (teamPageMemberForm) {
    teamPageMemberForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(teamPageMemberForm);
      fetch(TEAM_PAGE_API_URL, { method: 'POST', credentials: 'same-origin', body: fd })
        .then(function (res) {
          if (!res.ok) return res.json().then(function (j) { throw new Error(j.error || 'Could not upload member.'); });
          return res.json();
        })
        .then(function () {
          teamPageMemberForm.reset();
          loadTeamPageFromApi();
        })
        .catch(function (err) { alert(err.message || 'Could not upload member.'); });
    });
  }

  if (teamPageEditForm) {
    teamPageEditForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(teamPageEditForm);
      fetch(TEAM_PAGE_API_URL, { method: 'PUT', credentials: 'same-origin', body: fd })
        .then(function (res) {
          if (!res.ok) return res.json().then(function (j) { throw new Error(j.error || 'Could not save changes.'); });
          return res.json();
        })
        .then(function () {
          if (teamPageEditWrap) teamPageEditWrap.classList.add('is-hidden');
          teamPageEditForm.reset();
          loadTeamPageFromApi();
        })
        .catch(function (err) { alert(err.message || 'Could not save changes.'); });
    });
  }

  if (teamPageEditCancel) {
    teamPageEditCancel.addEventListener('click', function () {
      if (teamPageEditWrap) teamPageEditWrap.classList.add('is-hidden');
      if (teamPageEditForm) teamPageEditForm.reset();
    });
  }

  if (blockEditForm) {
    blockEditForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var bid = document.getElementById('block-edit-id').value;
      var mediaType = document.getElementById('block-edit-media-type').value;
      var layoutType = document.getElementById('block-edit-layout-type').value;
      var caption = document.getElementById('block-edit-caption').value;
      var sortOrder = parseInt(document.getElementById('block-edit-sort-order').value, 10);
      if (!isFinite(sortOrder)) sortOrder = 0;
      fetch(WORKS_PROJECTS_API_URL, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update-block', id: Number(bid), media_type: mediaType, layout_type: layoutType, caption: caption, sort_order: sortOrder }),
      })
        .then(function (res) {
          return res.json().then(function (j) {
            if (!res.ok) throw new Error((j && j.error) || 'Update failed.');
            return j;
          });
        })
        .then(function () {
          if (blockEditWrap) blockEditWrap.classList.add('is-hidden');
          if (activeWorksProjectId) openBlogTemplateEditor(activeWorksProjectId);
        })
        .catch(function (err) { alert(err.message || 'Could not update media block.'); });
    });
  }

  if (blockEditCancel) {
    blockEditCancel.addEventListener('click', function () {
      if (blockEditWrap) blockEditWrap.classList.add('is-hidden');
    });
  }

  if (footerThemeForm) {
    footerThemeForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var params = new URLSearchParams({
        gradient_start: footerThemeForm.elements.gradient_start.value,
        gradient_end: footerThemeForm.elements.gradient_end.value,
        glow_color: footerThemeForm.elements.glow_color.value,
        surface_color: footerThemeForm.elements.surface_color.value,
        text_color: footerThemeForm.elements.text_color.value,
      });
      fetch(FOOTER_THEME_API_URL, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      })
        .then(function (res) {
          if (!res.ok) return res.json().then(function (j) { throw new Error(j.error || 'Could not save footer theme.'); });
          return res.json();
        })
        .then(function () {
          alert('Footer theme saved.');
        })
        .catch(function (err) {
          alert(err.message || 'Could not save footer theme.');
        });
    });
  }

  document.addEventListener('click', function (e) {
    var editBlogBtn = e.target.closest('[data-action="edit-blog"]');
    if (editBlogBtn && blogForm && blogFormView && blogListView) {
      var pid = editBlogBtn.getAttribute('data-project-id');
      if (!pid) return;
      var list = Array.isArray(worksProjectsState) ? worksProjectsState : [];
      var project = null;
      var pIdx;
      for (pIdx = 0; pIdx < list.length; pIdx++) {
        if (String(list[pIdx].id) === String(pid)) {
          project = list[pIdx];
          break;
        }
      }
      if (!project) return;
      resetBlogEditor();
      setBlogManagementMode('project');
      blogListView.classList.add('is-hidden');
      blogFormView.classList.remove('is-hidden');
      if (blogFormTitle) blogFormTitle.textContent = 'Edit Work Project';
      if (blogEditId) blogEditId.value = String(project.id || '');
      if (blogForm.elements.title) blogForm.elements.title.value = project.title || '';
      if (blogForm.elements.slug) blogForm.elements.slug.value = project.slug || '';
      if (blogForm.elements.industry) blogForm.elements.industry.value = project.industry || 'all';
      if (blogForm.elements.categories) blogForm.elements.categories.value = project.categories || '';
      if (blogForm.elements.summary) blogForm.elements.summary.value = project.summary || '';
      if (blogForm.elements.main_media_type) blogForm.elements.main_media_type.value = project.main_media_type || 'image';
      if (blogForm.elements.sort_order) blogForm.elements.sort_order.value = String(project.sort_order || 0);
      if (blogForm.elements.is_published) blogForm.elements.is_published.value = String(project.is_published ? 1 : 0);
      return;
    }

    var templateBlogBtn = e.target.closest('[data-action="template-blog"]');
    if (templateBlogBtn && blogFormView && blogListView && blogForm) {
      var tpid = templateBlogBtn.getAttribute('data-project-id');
      if (!tpid) return;
      blogListView.classList.add('is-hidden');
      blogFormView.classList.remove('is-hidden');
      if (blogFormTitle) blogFormTitle.textContent = 'Template Editor';
      if (blogEditId) blogEditId.value = String(tpid);
      openBlogTemplateEditor(tpid);
      return;
    }

    var editBtn = e.target.closest('[data-action="edit-review"]');
    if (editBtn && reviewFormWrap && reviewForm) {
      var rid = editBtn.getAttribute('data-review-id');
      if (!rid) return;
      var list = Array.isArray(reviewsState) ? reviewsState : [];
      var found = null;
      var k;
      for (k = 0; k < list.length; k++) {
        if (list[k].id === rid) {
          found = list[k];
          break;
        }
      }
      if (!found) return;
      if (reviewEditId) reviewEditId.value = found.id;
      var t = reviewForm.querySelector('[name="text"]');
      var c = reviewForm.querySelector('[name="cite"]');
      var v = reviewForm.querySelector('[name="variant"]');
      if (t) t.value = found.text;
      if (c) c.value = found.cite;
      if (v) v.value = found.variant === 'red' ? 'red' : 'cream';
      if (reviewFormHeading) reviewFormHeading.textContent = 'Edit confession';
      reviewFormWrap.classList.remove('is-hidden');
    }

    var editTeamBtn = e.target.closest('[data-action="edit-team-member"]');
    if (editTeamBtn) {
      var memberId = editTeamBtn.getAttribute('data-member-id');
      var members = Array.isArray(teamIntroState.members) ? teamIntroState.members : [];
      var foundMember = null;
      var i;
      for (i = 0; i < members.length; i++) {
        if (String(members[i].id) === String(memberId)) {
          foundMember = members[i];
          break;
        }
      }
      if (!foundMember) return;
      var nextName = window.prompt('Member name', foundMember.member_name || '');
      if (nextName === null) return;
      nextName = nextName.trim();
      if (!nextName) return;
      var nextRole = window.prompt('Member role', foundMember.member_role || '');
      if (nextRole === null) return;
      var nextUrl = window.prompt('Profile URL (leave blank to make card non-clickable)', foundMember.profile_url || '');
      if (nextUrl === null) return;
      var payload = {
        id: Number(foundMember.id),
        member_name: nextName,
        member_role: String(nextRole || '').trim(),
        profile_url: String(nextUrl || '').trim(),
        alt_text: foundMember.alt_text || '',
        sort_order: foundMember.sort_order || 0,
        is_active: Number(foundMember.is_active) === 0 ? 0 : 1,
      };
      fetch(TEAM_INTRO_API_URL, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
        .then(function (res) {
          if (!res.ok) return res.json().then(function (j) { throw new Error(j.error || 'Update failed.'); });
          return res.json();
        })
        .then(function () {
          loadTeamIntroFromApi();
        })
        .catch(function (err) {
          alert(err.message || 'Could not update member.');
        });
    }
  });

  if (confirmDeleteReview) {
    confirmDeleteReview.addEventListener('click', function () {
      if (!pendingDeleteReviewId) {
        closeModal('modal-delete-review');
        return;
      }
      var token = getReviewApiToken();
      var headers = {};
      if (token) headers.Authorization = 'Bearer ' + token;
      fetch(CONFESSIONS_API_URL + '?id=' + encodeURIComponent(pendingDeleteReviewId), {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: headers,
      })
      .then(function (res) {
        if (!res.ok) return res.json().then(function (j) { throw new Error(j.error || 'Delete failed'); });
        return res.json();
      })
      .then(function () {
        pendingDeleteReviewId = null;
        closeModal('modal-delete-review');
        loadReviewsFromApi();
      })
      .catch(function (err) {
        alert(err.message || 'Could not delete confession.');
      });
    });
  }

  function openModal(el) {
    if (!el) return;
    el.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function closeModal(id) {
    var el = typeof id === 'string' ? document.getElementById(id) : id;
    if (!el) return;
    el.classList.remove('is-open');
    document.body.style.overflow = '';
    if (typeof id === 'string' && id === 'modal-delete-review') pendingDeleteReviewId = null;
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-action="delete-blog"]');
    if (btn) {
      e.preventDefault();
      var projectId = btn.getAttribute('data-project-id');
      if (!projectId) return;
      var sure = window.confirm('Delete this work project and its template media blocks?');
      if (!sure) return;
      fetch(WORKS_PROJECTS_API_URL + '?entity=project&id=' + encodeURIComponent(projectId), {
        method: 'DELETE',
        credentials: 'same-origin',
      })
        .then(function (res) {
          return res.json().then(function (j) {
            if (!res.ok) throw new Error((j && j.error) || 'Delete failed.');
            return j;
          });
        })
        .then(function () {
          loadWorksProjectsFromApi();
        })
        .catch(function (err) {
          alert(err.message || 'Could not delete project.');
        });
      return;
    }
    btn = e.target.closest('[data-action="delete-review"]');
    if (btn) {
      e.preventDefault();
      pendingDeleteReviewId = btn.getAttribute('data-review-id') || null;
      openModal(modalReview);
    }

    btn = e.target.closest('[data-action="move-team-member-up"],[data-action="move-team-member-down"]');
    if (btn) {
      var moveId = btn.getAttribute('data-member-id');
      var moveDir = btn.getAttribute('data-action') === 'move-team-member-up' ? -1 : 1;
      var members = Array.isArray(teamIntroState.members) ? teamIntroState.members : [];
      var moveIdx = -1;
      var i;
      for (i = 0; i < members.length; i++) {
        if (String(members[i].id) === String(moveId)) { moveIdx = i; break; }
      }
      var swapIdx = moveIdx + moveDir;
      if (moveIdx < 0 || swapIdx < 0 || swapIdx >= members.length) return;
      var mA = members[moveIdx];
      var mB = members[swapIdx];
      var orderA = Number(mA.sort_order) || 0;
      var orderB = Number(mB.sort_order) || 0;
      if (orderA === orderB) { orderA = moveIdx; orderB = swapIdx; }
      Promise.all([
        fetch(TEAM_INTRO_API_URL, {
          method: 'PUT', credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: Number(mA.id), member_name: mA.member_name || '', member_role: mA.member_role || '', profile_url: mA.profile_url || '', alt_text: mA.alt_text || '', sort_order: orderB, is_active: Number(mA.is_active) === 0 ? 0 : 1 }),
        }),
        fetch(TEAM_INTRO_API_URL, {
          method: 'PUT', credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: Number(mB.id), member_name: mB.member_name || '', member_role: mB.member_role || '', profile_url: mB.profile_url || '', alt_text: mB.alt_text || '', sort_order: orderA, is_active: Number(mB.is_active) === 0 ? 0 : 1 }),
        }),
      ]).then(function () { loadTeamIntroFromApi(); })
        .catch(function (err) { alert(err.message || 'Could not reorder.'); });
    }

    btn = e.target.closest('[data-action="toggle-team-member"]');
    if (btn) {
      var memberId = btn.getAttribute('data-member-id');
      var members = Array.isArray(teamIntroState.members) ? teamIntroState.members : [];
      var found = null;
      var i;
      for (i = 0; i < members.length; i++) {
        if (String(members[i].id) === String(memberId)) {
          found = members[i];
          break;
        }
      }
      if (!found) return;
      fetch(TEAM_INTRO_API_URL, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: Number(found.id),
          member_name: found.member_name || '',
          member_role: found.member_role || '',
          profile_url: found.profile_url || '',
          alt_text: found.alt_text || '',
          sort_order: Number(found.sort_order) || 0,
          is_active: Number(found.is_active) === 0 ? 1 : 0,
        }),
      })
        .then(function (res) {
          if (!res.ok) return res.json().then(function (j) { throw new Error(j.error || 'Update failed.'); });
          return res.json();
        })
        .then(function () {
          loadTeamIntroFromApi();
        })
        .catch(function (err) {
          alert(err.message || 'Could not update member.');
        });
    }

    btn = e.target.closest('[data-action="delete-team-member"]');
    if (btn) {
      var deleteId = btn.getAttribute('data-member-id');
      if (!deleteId) return;
      var ok = window.confirm('Delete this team member photo?');
      if (!ok) return;
      fetch(TEAM_INTRO_API_URL + '?id=' + encodeURIComponent(deleteId), {
        method: 'DELETE',
        credentials: 'same-origin',
      })
        .then(function (res) {
          if (!res.ok) return res.json().then(function (j) { throw new Error(j.error || 'Delete failed.'); });
          return res.json();
        })
        .then(function () {
          loadTeamIntroFromApi();
        })
        .catch(function (err) {
          alert(err.message || 'Could not delete member.');
        });
    }

    btn = e.target.closest('[data-action="move-team-page-up"],[data-action="move-team-page-down"]');
    if (btn) {
      var tpMoveId = btn.getAttribute('data-member-id');
      var tpDir = btn.getAttribute('data-action') === 'move-team-page-up' ? -1 : 1;
      var tpMembers = Array.isArray(teamPageState.members) ? teamPageState.members : [];
      var tpIdx = -1;
      for (var tpi = 0; tpi < tpMembers.length; tpi++) {
        if (String(tpMembers[tpi].id) === String(tpMoveId)) { tpIdx = tpi; break; }
      }
      var tpSwap = tpIdx + tpDir;
      if (tpIdx < 0 || tpSwap < 0 || tpSwap >= tpMembers.length) return;
      var tpA = tpMembers[tpIdx];
      var tpB = tpMembers[tpSwap];
      var tpOrdA = Number(tpA.sort_order) || 0;
      var tpOrdB = Number(tpB.sort_order) || 0;
      if (tpOrdA === tpOrdB) { tpOrdA = tpIdx; tpOrdB = tpSwap; }
      Promise.all([
        (function () { var fdA = new FormData(); fdA.append('id', String(tpA.id)); fdA.append('member_name', tpA.member_name || ''); fdA.append('member_role', tpA.member_role || ''); fdA.append('alt_text', tpA.alt_text || ''); fdA.append('sort_order', String(tpOrdB)); fdA.append('is_active', Number(tpA.is_active) !== 0 ? 'true' : 'false'); return fetch(TEAM_PAGE_API_URL, { method: 'PUT', credentials: 'same-origin', body: fdA }); }()),
        (function () { var fdB = new FormData(); fdB.append('id', String(tpB.id)); fdB.append('member_name', tpB.member_name || ''); fdB.append('member_role', tpB.member_role || ''); fdB.append('alt_text', tpB.alt_text || ''); fdB.append('sort_order', String(tpOrdA)); fdB.append('is_active', Number(tpB.is_active) !== 0 ? 'true' : 'false'); return fetch(TEAM_PAGE_API_URL, { method: 'PUT', credentials: 'same-origin', body: fdB }); }()),
      ]).then(function () { loadTeamPageFromApi(); })
        .catch(function (err) { alert(err.message || 'Could not reorder.'); });
    }

    btn = e.target.closest('[data-action="edit-team-page-member"]');
    if (btn) {
      var tpEditId = btn.getAttribute('data-member-id');
      var tpMembersList = Array.isArray(teamPageState.members) ? teamPageState.members : [];
      var tpFound = null;
      for (var tpei = 0; tpei < tpMembersList.length; tpei++) {
        if (String(tpMembersList[tpei].id) === String(tpEditId)) { tpFound = tpMembersList[tpei]; break; }
      }
      if (!tpFound) return;
      document.getElementById('team-page-edit-id').value = String(tpFound.id);
      document.getElementById('team-page-edit-sort').value = String(tpFound.sort_order || 0);
      document.getElementById('team-page-edit-active').value = Number(tpFound.is_active) !== 0 ? 'true' : 'false';
      document.getElementById('team-page-edit-name').value = tpFound.member_name || '';
      document.getElementById('team-page-edit-role').value = tpFound.member_role || '';
      document.getElementById('team-page-edit-alt').value = tpFound.alt_text || '';
      document.getElementById('team-page-edit-image').value = '';
      if (teamPageEditWrap) teamPageEditWrap.classList.remove('is-hidden');
      if (teamPageEditWrap) teamPageEditWrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    btn = e.target.closest('[data-action="toggle-team-page-member"]');
    if (btn) {
      var tpToggleId = btn.getAttribute('data-member-id');
      var tpToggleList = Array.isArray(teamPageState.members) ? teamPageState.members : [];
      var tpToggleFound = null;
      for (var tpti = 0; tpti < tpToggleList.length; tpti++) {
        if (String(tpToggleList[tpti].id) === String(tpToggleId)) { tpToggleFound = tpToggleList[tpti]; break; }
      }
      if (!tpToggleFound) return;
      var tpToggleFd = new FormData();
      tpToggleFd.append('id', String(tpToggleFound.id));
      tpToggleFd.append('member_name', tpToggleFound.member_name || '');
      tpToggleFd.append('member_role', tpToggleFound.member_role || '');
      tpToggleFd.append('alt_text', tpToggleFound.alt_text || '');
      tpToggleFd.append('sort_order', String(tpToggleFound.sort_order || 0));
      tpToggleFd.append('is_active', Number(tpToggleFound.is_active) === 0 ? 'true' : 'false');
      fetch(TEAM_PAGE_API_URL, { method: 'PUT', credentials: 'same-origin', body: tpToggleFd })
        .then(function (res) {
          if (!res.ok) return res.json().then(function (j) { throw new Error(j.error || 'Update failed.'); });
          return res.json();
        }).then(function () { loadTeamPageFromApi(); })
          .catch(function (err) { alert(err.message || 'Could not update member.'); });
    }

    btn = e.target.closest('[data-action="delete-team-page-member"]');
    if (btn) {
      var tpDelId = btn.getAttribute('data-member-id');
      if (!tpDelId) return;
      if (!window.confirm('Delete this team member?')) return;
      fetch(TEAM_PAGE_API_URL + '?id=' + encodeURIComponent(tpDelId), { method: 'DELETE', credentials: 'same-origin' })
        .then(function (res) {
          if (!res.ok) return res.json().then(function (j) { throw new Error(j.error || 'Delete failed.'); });
          return res.json();
        }).then(function () { loadTeamPageFromApi(); })
          .catch(function (err) { alert(err.message || 'Could not delete member.'); });
    }

    btn = e.target.closest('[data-action="move-works-up"],[data-action="move-works-down"]');
    if (btn) {
      var wMoveId = btn.getAttribute('data-project-id');
      var wDir = btn.getAttribute('data-action') === 'move-works-up' ? -1 : 1;
      var wItems = Array.isArray(worksProjectsState) ? worksProjectsState : [];
      var wIdx = -1;
      var wi;
      for (wi = 0; wi < wItems.length; wi++) {
        if (String(wItems[wi].id) === String(wMoveId)) { wIdx = wi; break; }
      }
      var wSwap = wIdx + wDir;
      if (wIdx < 0 || wSwap < 0 || wSwap >= wItems.length) return;
      var wA = wItems[wIdx];
      var wB = wItems[wSwap];
      var wOrdA = Number(wA.sort_order) || wIdx;
      var wOrdB = Number(wB.sort_order) || wSwap;
      Promise.all([
        fetch(WORKS_PROJECTS_API_URL, { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'update-project', id: Number(wA.id), title: wA.title, slug: wA.slug, industry: wA.industry || '', categories: wA.categories || '', summary: wA.summary || '', sort_order: wOrdB, is_published: wA.is_published }) }),
        fetch(WORKS_PROJECTS_API_URL, { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'update-project', id: Number(wB.id), title: wB.title, slug: wB.slug, industry: wB.industry || '', categories: wB.categories || '', summary: wB.summary || '', sort_order: wOrdA, is_published: wB.is_published }) }),
      ]).then(function () { loadWorksProjectsFromApi(); })
        .catch(function (err) { alert(err.message || 'Could not reorder.'); });
      return;
    }

    btn = e.target.closest('[data-action="edit-blog-block"]');
    if (btn) {
      var ebId = btn.getAttribute('data-block-id');
      if (!ebId) return;
      document.getElementById('block-edit-id').value = ebId;
      document.getElementById('block-edit-media-type').value = btn.getAttribute('data-media-type') || 'image';
      document.getElementById('block-edit-layout-type').value = btn.getAttribute('data-layout') || 'short';
      document.getElementById('block-edit-caption').value = btn.getAttribute('data-caption') || '';
      document.getElementById('block-edit-sort-order').value = btn.getAttribute('data-sort-order') || '0';
      if (blockEditWrap) blockEditWrap.classList.remove('is-hidden');
      if (blockEditWrap) blockEditWrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    btn = e.target.closest('[data-action="delete-blog-block"]');
    if (btn) {
      var blockId = btn.getAttribute('data-block-id');
      if (!blockId) return;
      var okBlock = window.confirm('Delete this media block?');
      if (!okBlock) return;
      fetch(WORKS_PROJECTS_API_URL + '?entity=block&id=' + encodeURIComponent(blockId), {
        method: 'DELETE',
        credentials: 'same-origin',
      })
        .then(function (res) {
          return res.json().then(function (j) {
            if (!res.ok) throw new Error((j && j.error) || 'Delete failed.');
            return j;
          });
        })
        .then(function () {
          if (activeWorksProjectId) openBlogTemplateEditor(activeWorksProjectId);
        })
        .catch(function (err) {
          alert(err.message || 'Could not delete media block.');
        });
    }
  });

  document.querySelectorAll('[data-close]').forEach(function (b) {
    b.addEventListener('click', function () {
      closeModal(b.getAttribute('data-close'));
    });
  });

  [modalBlog, modalReview].forEach(function (m) {
    if (!m) return;
    m.addEventListener('click', function (e) {
      if (e.target === m) closeModal(m.id);
    });
  });

  // Initial panel state: only blogs visible
  activateTab('blogs');
  fetch(ADMIN_AUTH_API_URL, { credentials: 'same-origin' })
    .then(function (res) {
      if (!res.ok) throw new Error('auth check failed');
      return res.json();
    })
    .then(function (data) {
      if (data && data.logged_in) {
        showDashboard(data.username || 'Admin');
      } else {
        showLogin();
      }
    })
    .catch(function () {
      showLogin();
    });
})();
