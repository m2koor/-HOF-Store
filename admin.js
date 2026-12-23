(() => {
  'use strict';

  const c = window.HOF_CONFIG || {};
  const $ = id => document.getElementById(id);

  const say = (id, message) => {
    const el = $(id);
    if (el) el.textContent = message || '';
  };

  const BUCKET = c.STORAGE_BUCKET || 'product-images';

  // CHECK CONFIGURATION
  if (
    !window.supabase ||
    typeof window.supabase.createClient !== 'function' ||
    !c.SUPABASE_URL ||
    !c.SUPABASE_PUBLISHABLE_KEY ||
    !c.ADMIN_UID
  ) {
    say('login-message', 'HOF configuration is incomplete. Please check config.js.');
    console.error('HOF configuration or Supabase library is missing.');
    return;
  }

  // CONNECT TO SUPABASE
  const db = window.supabase.createClient(
    c.SUPABASE_URL,
    c.SUPABASE_PUBLISHABLE_KEY
  );

  let existing = [];

  // SHOW LOGIN
  function showLogin(message = '') {
    const panel = $('login-panel');
    const dashboard = $('dashboard');

    if (panel) panel.classList.remove('hidden');
    if (dashboard) dashboard.classList.add('hidden');

    say('login-message', message);
  }

  // VERIFY ADMIN
  async function verify() {
    try {
      const { data, error } = await db.auth.getUser();
      const user = data?.user;

      if (error || !user || user.id !== c.ADMIN_UID) {
        if (user) {
          await db.auth.signOut();
        }

        showLogin('Please sign in with your authorised HOF account.');
        return;
      }

      $('login-panel').classList.add('hidden');
      $('dashboard').classList.remove('hidden');

      await load();

    } catch (err) {
      showLogin('Authentication failed: ' + err.message);
      console.error('Authentication error:', err);
    }
  }

  // AUTHENTICATION STATE
  db.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') {
      showLogin('Your session has ended. Please sign in again.');
    }

    if (session && session.user?.id !== c.ADMIN_UID) {
      showLogin('Unauthorised account.');

      setTimeout(() => {
        db.auth.signOut();
      }, 0);
    }
  });

  // LOGIN
  $('login-form').addEventListener('submit', async e => {
    e.preventDefault();

    $('login-button').disabled = true;
    say('login-message', 'Signing in...');

    try {
      const { error } = await db.auth.signInWithPassword({
        email: $('email').value.trim(),
        password: $('password').value
      });

      if (error) throw error;

      await verify();

    } catch (err) {
      say('login-message', err.message);
      console.error('Login error:', err);

    } finally {
      $('login-button').disabled = false;
    }
  });

  // LOGOUT
  $('logout').onclick = async () => {
    try {
      const { error } = await db.auth.signOut();

      if (error) throw error;

      showLogin('Signed out.');

    } catch (err) {
      say('login-message', 'Sign out failed: ' + err.message);
    }
  };

  // FORMAT PRICE
  function money(n) {
    return '₦' + Number(n || 0).toLocaleString('en-NG');
  }

  // GET STORAGE IMAGE PATH
  function storagePath(url) {
    if (typeof url !== 'string') return null;

    const marker = `/storage/v1/object/public/${BUCKET}/`;
    const index = url.indexOf(marker);

    if (index === -1) return null;

    try {
      return decodeURIComponent(
        url.slice(index + marker.length).split('?')[0]
      );
    } catch {
      return null;
    }
  }

  // REMOVE UPLOADED IMAGES
  async function removeImages(urls) {
    const paths = urls.map(storagePath).filter(Boolean);

    if (!paths.length) return;

    const { error } = await db.storage
      .from(BUCKET)
      .remove(paths);

    if (error) throw error;
  }

  // PRODUCT BADGE
  function makeBadge(label, state) {
    const badge = document.createElement('span');

    badge.className = `admin-product-badge ${state}`;
    badge.textContent = label;

    return badge;
  }

  // PRODUCT IMAGE PREVIEW
  function makeImagePreview(url, name) {
    const image = document.createElement('img');

    image.alt = name || 'Product image';
    image.loading = 'lazy';

    if (url) {
      image.src = url;

      image.onerror = () => {
        image.removeAttribute('src');
        image.alt = 'Image unavailable';
        image.classList.add('image-unavailable');
      };

    } else {
      image.alt = 'No product image';
      image.classList.add('image-unavailable');
    }

    return image;
  }

  // LOAD PRODUCTS
  async function load() {
    say('list-message', 'Loading products...');

    try {
      const { data, error } = await db
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const box = $('product-list');

      if (!box) {
        throw new Error('Product list element was not found.');
      }

      box.replaceChildren();

      if (!data?.length) {
        say('list-message', 'No products yet. Add your first product.');
        return;
      }

      say('list-message', data.length + ' product(s)');

      data.forEach(p => {
        const row = document.createElement('article');
        row.className = 'admin-product';

        const images = Array.isArray(p.images) ? p.images : [];

        const gallery = document.createElement('div');
        gallery.className = 'admin-product-gallery';

        gallery.append(
          makeImagePreview(images[0], p.name)
        );

        if (images.length > 1) {
          const count = document.createElement('span');

          count.className = 'admin-image-count';
          count.textContent = `+${images.length - 1} photos`;

          gallery.append(count);
        }

        const info = document.createElement('div');
        info.className = 'admin-product-info';

        const h = document.createElement('h3');
        h.textContent = p.name || 'Untitled product';

        const price = document.createElement('p');
        price.className = 'admin-product-price';
        price.textContent = `${money(p.price)} / ${p.unit || 'unit'}`;

        const category = document.createElement('p');
        category.className = 'admin-product-category';
        category.textContent = p.category || 'Uncategorised';

        const badges = document.createElement('div');
        badges.className = 'admin-product-badges';

        badges.append(
          makeBadge(
            p.is_available ? 'Available' : 'Unavailable',
            p.is_available ? 'available' : 'unavailable'
          )
        );

        if (p.is_new_arrival) {
          badges.append(
            makeBadge('New arrival', 'new-arrival')
          );
        }

        info.append(h, price, category, badges);

        if (p.description) {
          const description = document.createElement('p');

          description.className = 'admin-product-description';
          description.textContent = p.description;

          info.append(description);
        }

        const actions = document.createElement('div');
        actions.className = 'admin-product-actions';

        const edit = document.createElement('button');
        edit.type = 'button';
        edit.className = 'outline-button';
        edit.textContent = 'EDIT';
        edit.onclick = () => startEdit(p);

        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'outline-button';
        del.textContent = 'DELETE';
        del.onclick = () => remove(p);

        actions.append(edit, del);

        row.append(gallery, info, actions);
        box.append(row);
      });

    } catch (err) {
      say('list-message', 'Could not load products: ' + err.message);
      console.error('Product loading error:', err);
    }
  }

  // EDIT PRODUCT
  function startEdit(p) {
    $('product-id').value = p.id;
    $('name').value = p.name || '';
    $('price').value = p.price ?? '';
    $('category').value = p.category || '';
    $('unit').value = p.unit || 'yard';
    $('description').value = p.description || '';

    $('available').checked = p.is_available !== false;
    $('new-arrival').checked = !!p.is_new_arrival;

    existing = Array.isArray(p.images) ? [...p.images] : [];

    $('form-title').textContent = 'Edit product';
    $('save-button').textContent = 'UPDATE PRODUCT';
    $('cancel-edit').classList.remove('hidden');

    say(
      'form-message',
      existing.length + ' existing photo(s); new photos will be added.'
    );

    $('product-form').scrollIntoView({
      behavior: 'smooth'
    });
  }

  // RESET FORM
  function reset() {
    $('product-form').reset();
    $('product-id').value = '';
    $('available').checked = true;

    existing = [];

    $('form-title').textContent = 'Add a product';
    $('save-button').textContent = 'SAVE PRODUCT';
    $('cancel-edit').classList.add('hidden');

    say('form-message', '');
  }

  $('cancel-edit').onclick = reset;

  // UPLOAD IMAGES
  async function upload(files) {
    const urls = [];

    try {
      for (const f of files) {
        if (!f.type.startsWith('image/')) {
          throw Error(f.name + ' is not an image.');
        }

        if (f.size > 10 * 1024 * 1024) {
          throw Error(f.name + ' exceeds 10 MB.');
        }

        const uniqueId = crypto.randomUUID
          ? crypto.randomUUID()
          : Date.now() + '-' + Math.random().toString(36).slice(2);

        const path =
          c.ADMIN_UID + '/' +
          uniqueId + '-' +
          f.name.replace(/[^a-zA-Z0-9._-]/g, '-');

        const { error } = await db.storage
          .from(BUCKET)
          .upload(path, f, {
            upsert: false,
            contentType: f.type
          });

        if (error) throw error;

        const publicUrl = db.storage
          .from(BUCKET)
          .getPublicUrl(path).data.publicUrl;

        urls.push(publicUrl);
      }

      return urls;

    } catch (err) {
      if (urls.length) {
        try {
          await removeImages(urls);
        } catch (cleanupError) {
          console.error('Image cleanup failed:', cleanupError);
        }
      }

      throw err;
    }
  }

  // SAVE OR UPDATE PRODUCT
  $('product-form').addEventListener('submit', async e => {
    e.preventDefault();

    $('save-button').disabled = true;
    say('form-message', 'Saving...');

    let added = [];

    try {
      const name = $('name').value.trim();
      const price = Number($('price').value);

      if (!name) {
        throw Error('Please enter a product name.');
      }

      if (!Number.isFinite(price) || price < 0 || $('price').value.trim() === '') {
        throw Error('Please enter a valid product price.');
      }

      const files = [...$('images').files];

      if (files.length) {
        added = await upload(files);
      }

      const record = {
        name,
        price,
        category: $('category').value,
        unit: $('unit').value,
        description: $('description').value.trim(),
        images: [...existing, ...added],
        is_available: $('available').checked,
        is_new_arrival: $('new-arrival').checked,
        updated_at: new Date().toISOString()
      };

      const id = $('product-id').value;

      const result = id
        ? await db.from('products').update(record).eq('id', id)
        : await db.from('products').insert(record);

      if (result.error) throw result.error;

      say(
        'form-message',
        id ? 'Product updated.' : 'Product added.'
      );

      reset();
      await load();

    } catch (err) {
      if (added.length) {
        try {
          await removeImages(added);
        } catch (cleanupError) {
          console.error('Image cleanup failed:', cleanupError);
        }
      }

      say('form-message', 'Save failed: ' + err.message);
      console.error('Product save error:', err);

    } finally {
      $('save-button').disabled = false;
    }
  });

  // DELETE PRODUCT
  async function remove(p) {
    const confirmed = window.confirm(
      `Delete "${p.name}" from your catalogue?\n\n` +
      'The product record will be deleted, but its uploaded images will remain in Storage.'
    );

    if (!confirmed) return;

    say('list-message', 'Deleting product...');

    try {
      const { error } = await db
        .from('products')
        .delete()
        .eq('id', p.id);

      if (error) throw error;

      say('list-message', 'Product deleted successfully.');

      await load();

    } catch (err) {
      say('list-message', 'Delete failed: ' + err.message);
      console.error('Product deletion error:', err);
    }
  }

  // REFRESH PRODUCTS
  $('refresh').onclick = load;

  // START
  verify();

})();
