/**
 * Admin: marketing blog posts (api/blog-posts.php)
 */
(function () {
  'use strict';

  var API = './api/blog-posts.php';
  var listEl = document.getElementById('article-list');
  var listView = document.getElementById('article-list-view');
  var formView = document.getElementById('article-form-view');
  var searchEl = document.getElementById('article-search');
  var btnNew = document.getElementById('btn-new-article');
  var btnCancel = document.getElementById('article-form-cancel');
  var form = document.getElementById('article-post-form');
  var formHeading = document.getElementById('article-form-heading');
  var editId = document.getElementById('article-edit-id');
  var previewWrap = document.getElementById('article-image-preview-wrap');
  var previewImg = document.getElementById('article-image-preview');
  var fileInput = document.getElementById('article-blog-image');
  var contentField = document.getElementById('article-content-html');
  var editorReady = false;

  var state = [];

  function escapeHtml(s) {
    var d = document.createElement('div');
    d.textContent = s == null ? '' : String(s);
    return d.innerHTML;
  }

  function escapeAttr(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;');
  }

  function truncate(str, len) {
    if (!str) return '';
    if (str.length <= len) return str;
    return str.slice(0, len - 1).trim() + '\u2026';
  }

  function setCategoriesFromString(raw) {
    var set = {};
    String(raw || '')
      .split(',')
      .map(function (x) {
        return x.trim().toLowerCase();
      })
      .filter(Boolean)
      .forEach(function (k) {
        set[k] = true;
      });
    ['design', 'develop', 'market', 'manage', 'hosting', 'service'].forEach(function (k) {
      var el = form.elements['cat_' + k];
      if (el) el.checked = !!set[k];
    });
  }

  function initEditor() {
    if (editorReady || !contentField || typeof window.tinymce === 'undefined') return;
    window.tinymce.init({
      selector: '#article-content-html',
      base_url: 'https://cdn.jsdelivr.net/npm/tinymce@6.8.5',
      suffix: '.min',
      menubar: false,
      branding: false,
      height: 420,
      plugins: 'link lists table code autoresize',
      toolbar:
        'undo redo | formatselect | bold italic underline | alignleft aligncenter alignright | bullist numlist | link | removeformat | code',
      content_style:
        "body { font-family: 'DM Sans', sans-serif; font-size: 15px; line-height: 1.65; } h2, h3 { color: #2563eb; }",
    });
    editorReady = true;
  }

  function getContentHtml() {
    if (editorReady && window.tinymce) {
      var ed = window.tinymce.get('article-content-html');
      if (ed) return ed.getContent();
    }
    return contentField ? contentField.value : '';
  }

  function setContentHtml(html) {
    if (editorReady && window.tinymce) {
      var ed = window.tinymce.get('article-content-html');
      if (ed) {
        ed.setContent(html || '');
        return;
      }
    }
    if (contentField) contentField.value = html || '';
  }

  function resetForm() {
    if (!form) return;
    form.reset();
    if (editId) editId.value = '';
    if (previewWrap) previewWrap.classList.add('is-hidden');
    if (previewImg) previewImg.removeAttribute('src');
    setContentHtml('');
    setCategoriesFromString('');
  }

  function showList() {
    if (listView) listView.classList.remove('is-hidden');
    if (formView) formView.classList.add('is-hidden');
    resetForm();
  }

  function showForm(isEdit) {
    if (listView) listView.classList.add('is-hidden');
    if (formView) formView.classList.remove('is-hidden');
    if (formHeading) formHeading.textContent = isEdit ? 'Edit blog' : 'New blog post';
  }

  function renderList() {
    if (!listEl) return;
    var needle = searchEl ? searchEl.value.trim().toLowerCase() : '';
    var items = Array.isArray(state) ? state : [];
    listEl.innerHTML = '';
    var i;
    for (i = 0; i < items.length; i++) {
      var it = items[i];
      var hay = (
        (it.title || '') +
        ' ' +
        (it.slug || '') +
        ' ' +
        (it.categories || '')
      ).toLowerCase();
      if (needle && hay.indexOf(needle) === -1) continue;
      var row = document.createElement('div');
      row.className = 'admin-blog-row';
      row.innerHTML =
        '<div class="admin-blog-row-main">' +
        '<strong>' +
        escapeHtml(truncate(it.title, 80)) +
        '</strong>' +
        '<span class="admin-hint">' +
        escapeHtml(it.slug || '') +
        (Number(it.is_featured) ? ' · featured' : '') +
        (Number(it.is_published) ? '' : ' · draft') +
        '</span></div>' +
        '<div class="admin-table-actions">' +
        '<button type="button" class="admin-btn-edit" data-action="edit-article" data-article-id="' +
        escapeAttr(it.id) +
        '">Edit</button> ' +
        '<button type="button" class="admin-btn-danger" data-action="delete-article" data-article-id="' +
        escapeAttr(it.id) +
        '">Delete</button>' +
        '</div>';
      listEl.appendChild(row);
    }
    if (!listEl.children.length) {
      listEl.innerHTML = '<p class="admin-hint">No posts yet. Click “New blog post”.</p>';
    }
  }

  function loadArticles() {
    if (!listEl) return;
    listEl.innerHTML = '<p class="admin-loading">Loading posts…</p>';
    fetch(API + '?admin=1', { credentials: 'same-origin' })
      .then(function (res) {
        return res.json().then(function (j) {
          if (!res.ok) throw new Error((j && j.error) || 'Failed to load posts.');
          return j;
        });
      })
      .then(function (rows) {
        state = Array.isArray(rows) ? rows : [];
        renderList();
      })
      .catch(function (err) {
        console.error(err);
        state = [];
        listEl.innerHTML =
          '<p class="admin-error">' + escapeHtml(err.message || 'Could not load posts.') + '</p>';
      });
  }

  function openEdit(id) {
    var list = Array.isArray(state) ? state : [];
    var found = null;
    var i;
    for (i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(id)) {
        found = list[i];
        break;
      }
    }
    if (!found || !form) return;
    resetForm();
    editId.value = String(found.id);
    form.elements.title.value = found.title || '';
    form.elements.meta_title.value = found.meta_title || '';
    form.elements.meta_keywords.value = found.meta_keywords || '';
    form.elements.meta_excerpt.value = found.meta_excerpt || '';
    form.elements.author.value = found.author || '';
    form.elements.slug.value = found.slug || '';
    setContentHtml(found.content_html || '');
    form.elements.is_featured.checked = Number(found.is_featured) === 1;
    form.elements.is_published.value = Number(found.is_published) === 0 ? '0' : '1';
    form.elements.sort_order.value = String(found.sort_order != null ? found.sort_order : 0);
    if (found.published_at) {
      var d = String(found.published_at).slice(0, 10);
      form.elements.published_at.value = d;
    }
    setCategoriesFromString(found.categories || '');
    if (found.image_url && previewImg && previewWrap) {
      previewImg.src = found.image_url;
      previewWrap.classList.remove('is-hidden');
    }
    showForm(true);
  }

  if (btnNew && form) {
    btnNew.addEventListener('click', function () {
      resetForm();
      showForm(false);
    });
  }

  if (btnCancel) {
    btnCancel.addEventListener('click', function () {
      showList();
      loadArticles();
    });
  }

  if (searchEl) {
    searchEl.addEventListener('input', function () {
      renderList();
    });
  }

  if (fileInput && previewImg && previewWrap) {
    fileInput.addEventListener('change', function () {
      var f = fileInput.files && fileInput.files[0];
      if (!f) return;
      var url = URL.createObjectURL(f);
      previewImg.src = url;
      previewWrap.classList.remove('is-hidden');
    });
  }

  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(form);
      fd.set('content_html', getContentHtml());
      var idVal = editId ? editId.value.trim() : '';
      if (idVal) {
        fd.append('action', 'update-article');
        fd.append('id', idVal);
      } else {
        fd.append('action', 'create-article');
      }
      fetch(API, {
        method: 'POST',
        credentials: 'same-origin',
        body: fd,
      })
        .then(function (res) {
          return res.json().then(function (j) {
            if (!res.ok) throw new Error((j && j.error) || 'Save failed.');
            return j;
          });
        })
        .then(function () {
          showList();
          loadArticles();
          alert('Saved.');
        })
        .catch(function (err) {
          alert(err.message || 'Could not save post.');
        });
    });
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-action="edit-article"]');
    if (btn) {
      e.preventDefault();
      openEdit(btn.getAttribute('data-article-id'));
      return;
    }
    btn = e.target.closest('[data-action="delete-article"]');
    if (btn) {
      e.preventDefault();
      var aid = btn.getAttribute('data-article-id');
      if (!aid) return;
      if (!window.confirm('Delete this blog post permanently?')) return;
      fetch(API + '?entity=article&id=' + encodeURIComponent(aid), {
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
          loadArticles();
        })
        .catch(function (err) {
          alert(err.message || 'Could not delete.');
        });
    }
  });

  var articlesTab = document.querySelector('.admin-tab[data-tab="articles"]');
  if (articlesTab) {
    articlesTab.addEventListener('click', function () {
      initEditor();
      loadArticles();
    });
  }

  // Initialize editor early for first-time open/edit flows.
  initEditor();
})();
