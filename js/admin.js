document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('addForm');
    const imgFileWrap = document.getElementById('imgFileWrap');
    const imgUrlWrap = document.getElementById('imgUrlWrap');
    const imageFile = document.getElementById('imageFile');
    const imageUrl = document.getElementById('imageUrl');
    const categorySelect = document.getElementById('category');
    const editIdInput = document.getElementById('editId');
    const editCatInput = document.getElementById('editCat');
    const submitBtn = document.getElementById('submitBtn');
    const cancelEditBtn = document.getElementById('cancelEditBtn');
    const videoUrlGroup = document.getElementById('videoUrlGroup');
    const episodesGroup = document.getElementById('episodesGroup');
    const episodesContainer = document.getElementById('episodesContainer');
    const addEpisodeBtn = document.getElementById('addEpisodeBtn');
    const videoUrlInput = document.getElementById('videoUrl');

    function toggleEpisodeFields() {
        const isSerie = categorySelect.value === 'serie';
        episodesGroup.classList.toggle('hidden', !isSerie);
        if (isSerie) {
            videoUrlInput.removeAttribute('required');
        } else {
            videoUrlInput.setAttribute('required', 'required');
            episodesContainer.innerHTML = '';
        }
    }

    categorySelect.addEventListener('change', toggleEpisodeFields);

    function escapeAttr(s) {
        if (!s) return '';
        return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function renderEpisodeRow(ep, index) {
        return `
            <div class="episode-block" data-index="${index}">
                <div class="episode-row">
                    <input type="number" placeholder="Saison" value="${ep.season || 1}" min="1" class="ep-saison">
                    <input type="number" placeholder="Ép." value="${ep.episode || ''}" min="1" class="ep-num">
                    <input type="text" placeholder="Titre" value="${escapeAttr(ep.title)}" class="ep-title">
                    <input type="number" placeholder="Min" value="${escapeAttr(ep.duration)}" min="0" class="ep-duration" title="Durée en minutes">
                    <input type="url" placeholder="URL vidéo" value="${escapeAttr(ep.videoUrl)}" class="ep-url">
                    <button type="button" class="btn-remove-ep" title="Supprimer">×</button>
                </div>
                <textarea class="ep-description" placeholder="Description de l'épisode (optionnel)" rows="2">${escapeAttr(ep.description)}</textarea>
            </div>
        `;
    }

    function addEpisodeRow(ep = {}) {
        const index = episodesContainer.querySelectorAll('.episode-block').length;
        const div = document.createElement('div');
        div.innerHTML = renderEpisodeRow(ep, index);
        episodesContainer.appendChild(div.firstElementChild);
        const block = episodesContainer.lastElementChild;
        block.querySelector('.btn-remove-ep').addEventListener('click', () => block.remove());
    }

    addEpisodeBtn?.addEventListener('click', () => addEpisodeRow());

    function getEpisodes() {
        const blocks = episodesContainer.querySelectorAll('.episode-block');
        return [...blocks].map(block => ({
            season: parseInt(block.querySelector('.ep-saison').value, 10) || 1,
            episode: parseInt(block.querySelector('.ep-num').value, 10) || 0,
            title: block.querySelector('.ep-title').value.trim() || 'Épisode',
            duration: block.querySelector('.ep-duration').value.trim() || '',
            description: block.querySelector('.ep-description').value.trim() || '',
            videoUrl: block.querySelector('.ep-url').value.trim()
        })).filter(ep => ep.videoUrl);
    }

    document.querySelectorAll('.option-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.option-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            const val = tab.dataset.option;
            if (val === 'file') {
                imgFileWrap.classList.remove('hidden');
                imgUrlWrap.classList.add('hidden');
            } else {
                imgFileWrap.classList.add('hidden');
                imgUrlWrap.classList.remove('hidden');
            }
        });
    });

    document.querySelectorAll('.list-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.list-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            document.getElementById('filmsList').classList.toggle('hidden', tab.dataset.list !== 'films');
            document.getElementById('seriesList').classList.toggle('hidden', tab.dataset.list !== 'series');
        });
    });

    cancelEditBtn.addEventListener('click', () => {
        editIdInput.value = '';
        editCatInput.value = '';
        form.reset();
        imageFile.value = '';
        episodesContainer.innerHTML = '';
        toggleEpisodeFields();
        submitBtn.textContent = 'Ajouter au site';
        cancelEditBtn.classList.add('hidden');
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const category = categorySelect.value;
        const title = document.getElementById('title').value.trim();
        const description = document.getElementById('description').value.trim();
        let videoUrl = document.getElementById('videoUrl').value.trim();
        const duration = document.getElementById('duration').value.trim();
        const year = document.getElementById('year').value.trim();
        const genre = document.getElementById('genre').value.trim();

        const episodes = category === 'serie' ? getEpisodes() : [];
        if (category === 'serie' && episodes.length && !videoUrl) videoUrl = episodes[0].videoUrl;
        if (!videoUrl && (!episodes || episodes.length === 0)) {
            alert('Indique au moins une URL vidéo (champ principal ou épisode).');
            return;
        }

        let image = '';
        const useFile = document.querySelector('input[name="imgType"]:checked').value === 'file';

        if (useFile && imageFile.files.length) {
            image = await fileToBase64(imageFile.files[0]);
        } else if (!useFile && imageUrl.value.trim()) {
            image = imageUrl.value.trim();
        } else if (!editIdInput.value) {
            alert('Choisis une image (fichier ou URL).');
            return;
        }

        const isEditing = editIdInput.value && editCatInput.value;

        if (isEditing) {
            const updates = { title, description: description || '', videoUrl, duration: duration || '-', year: year || '-', genre: genre || '-' };
            if (image) updates.image = image;
            if (category === 'serie' && episodes.length) updates.episodes = episodes;
            try {
                const ok = await updateItem(editCatInput.value, editIdInput.value, updates);
                if (!ok) return;
                editIdInput.value = '';
                editCatInput.value = '';
                form.reset();
                imageFile.value = '';
                episodesContainer.innerHTML = '';
                toggleEpisodeFields();
                submitBtn.textContent = 'Ajouter au site';
                cancelEditBtn.classList.add('hidden');
                showSuccessEdit();
                renderLists();
            } catch (err) {
                const errMsg = (err.message || '').toLowerCase();
                const needsDescriptionCol = errMsg.includes('column') || errMsg.includes('description');
                const msg = needsDescriptionCol 
                    ? 'La colonne "description" n\'existe pas. Ouvre le fichier supabase-add-description.sql, copie son contenu, et exécute-le dans Supabase (SQL Editor).'
                    : 'Erreur lors de la modification. Vérifie ta config Supabase.\n\n' + (err.message || '');
                alert(msg);
            }
        } else {
            if (!image) {
                alert('Choisis une image (fichier ou URL).');
                return;
            }
            const item = {
                title,
                description: description || '',
                image,
                videoUrl,
                duration: duration || '-',
                year: year || '-',
                genre: genre || '-'
            };
            if (category === 'serie' && episodes.length) item.episodes = episodes;
            try {
                await addItem(category, item);
                form.reset();
                imageFile.value = '';
                episodesContainer.innerHTML = '';
                toggleEpisodeFields();
                showSuccess();
                renderLists();
            } catch (err) {
                alert('Erreur lors de l\'ajout. Vérifie ta config Supabase.');
            }
        }
    });

    function fileToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    function showSuccess() {
        const existing = document.querySelector('.msg-success');
        if (existing) existing.remove();
        const msg = document.createElement('div');
        msg.className = 'msg-success';
        msg.textContent = '✓ Contenu ajouté ! Il apparaît maintenant sur le site.';
        form.insertBefore(msg, form.firstChild);
        setTimeout(() => msg.remove(), 3000);
    }

    function showSuccessEdit() {
        const existing = document.querySelector('.msg-success');
        if (existing) existing.remove();
        const msg = document.createElement('div');
        msg.className = 'msg-success';
        msg.textContent = '✓ Contenu modifié !';
        form.insertBefore(msg, form.firstChild);
        setTimeout(() => msg.remove(), 3000);
    }

    function loadItemForEdit(id, cat) {
        const item = getItemById(cat, id);
        if (!item) return;
        editIdInput.value = id;
        editCatInput.value = cat;
        categorySelect.value = cat === 'film' ? 'film' : 'serie';
        toggleEpisodeFields();
        document.getElementById('title').value = item.title || '';
        document.getElementById('description').value = item.description || '';
        document.getElementById('videoUrl').value = item.videoUrl || '';
        document.getElementById('duration').value = (item.duration && item.duration !== '-') ? item.duration : '';
        document.getElementById('year').value = (item.year && item.year !== '-') ? item.year : '';
        document.getElementById('genre').value = (item.genre && item.genre !== '-') ? item.genre : '';
        episodesContainer.innerHTML = '';
        if (cat === 'serie' && item.episodes?.length) {
            item.episodes.forEach(ep => addEpisodeRow(ep));
        }
        if (item.image) {
            document.querySelector('input[name="imgType"][value="url"]').checked = true;
            document.querySelector('.option-tab[data-option="file"]').classList.remove('active');
            document.querySelector('.option-tab[data-option="url"]').classList.add('active');
            imgFileWrap.classList.add('hidden');
            imgUrlWrap.classList.remove('hidden');
            imageUrl.value = item.image;
        }
        imageFile.value = '';
        submitBtn.textContent = 'Modifier';
        cancelEditBtn.classList.remove('hidden');
    }

    function renderLists() {
        const content = getContent();

        const filmsList = document.getElementById('filmsList');
        filmsList.innerHTML = content.films.map(item => renderItem(item, 'film')).join('');

        const seriesList = document.getElementById('seriesList');
        seriesList.innerHTML = content.series.map(item => renderItem(item, 'serie')).join('');

        document.querySelectorAll('.btn-delete').forEach(btn => {
            btn.addEventListener('click', async () => {
                const id = btn.dataset.id;
                const cat = btn.dataset.cat;
                if (confirm('Supprimer ce contenu ?')) {
                    try {
                        await deleteItem(cat, id);
                        renderLists();
                    } catch (err) {
                        alert('Erreur lors de la suppression.');
                    }
                }
            });
        });

        document.querySelectorAll('.btn-edit').forEach(btn => {
            btn.addEventListener('click', () => {
                loadItemForEdit(btn.dataset.id, btn.dataset.cat);
            });
        });
    }

    function renderItem(item, cat) {
        const imgHtml = item.image
            ? `<img src="${item.image}" alt="${item.title}">`
            : `<div class="item-placeholder">?</div>`;
        const meta = [item.genre, item.year].filter(v => v && v !== '-').join(' • ') || '-';
        const canDelete = !!item.id;
        const delBtn = canDelete
            ? `<button class="btn-delete" data-id="${item.id}" data-cat="${cat}">Supprimer</button>`
            : '';
        const canEdit = !!item.id;
        const editBtn = canEdit
            ? `<button class="btn-edit" data-id="${item.id}" data-cat="${cat}">Modifier</button>`
            : '';
        return `
            <div class="content-item">
                ${imgHtml}
                <div class="content-item-info">
                    <h4>${item.title}</h4>
                    <span>${meta}</span>
                </div>
                <div class="content-item-actions">
                    ${editBtn}
                    ${delBtn}
                </div>
            </div>
        `;
    }

    toggleEpisodeFields();
    loadContentAsync().then(() => renderLists());
});
