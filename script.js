// Rechorder - simple lyrics + chords app with document management
(function(){
  const LS_KEY = 'chorder_data_v1';
  const LS_TEXT_SIZE_KEY = 'chorder_text_size_v1';
  const songTitle = document.getElementById('song-title');
  const textarea = document.getElementById('lyrics');
  const btnLyrics = document.getElementById('btn-lyrics');
  const btnChord = document.getElementById('btn-chord');
  const btnHome = document.getElementById('btn-home');
  const btnPrint = document.getElementById('btn-print');
  const btnIncreaseSize = document.getElementById('btn-increase-size');
  const btnDecreaseSize = document.getElementById('btn-decrease-size');
  const textSizeLabel = document.getElementById('text-size-label');
  const display = document.getElementById('lyrics-display');
  const displayTitle = document.getElementById('display-title');
  const lyricsContent = document.getElementById('lyrics-content');
  const selector = document.getElementById('chord-selector');
  const tooltip = document.getElementById('chord-tooltip');
  const dashboard = document.getElementById('dashboard');
  const unifiedEditor = document.querySelector('.unified-editor');

  let isChordingMode = false; // Track current mode
  let currentTextSize = 'medium'; // Default text size: small, medium, large  // list of chords arranged by circle of fifths
  const CHORDS_CIRCLE_OF_FIFTHS = ['C','G','D','A','E','B','F#','Db','Ab','Eb','Bb','F'];
  const CHORDS_MINOR = ['Am','Em','Bm','F#m','C#m','G#m','Ebm','Bbm','Fm','Cm','Gm','Dm'];
  const CHORDS_SEVENTH = ['C7','G7','D7','A7','E7','B7','F#7','Db7','Ab7','Eb7','Bb7','F7'];
  const ALL_CHORDS = ['C','Cm','C7','D','Dm','D7','E','Em','E7','F','Fm','F7','G','Gm','G7','A','Am','A7','B','Bm','B7'];	// chord fingerings: strings E A D G B e (low-to-high) 'x' muted, 0 open, number fret
	const CHORD_DATA = {
		C:['x','3','2','0','1','0'],
		Cm:['x','3','5','5','4','3'],
		'C7':['x','3','2','3','1','0'],
		D:['x','x','0','2','3','2'],
		Dm:['x','x','0','2','3','1'],
		'D7':['x','x','0','2','1','2'],
		E:['0','2','2','1','0','0'],
		Em:['0','2','2','0','0','0'],
		'E7':['0','2','0','1','0','0'],
		F:['1','3','3','2','1','1'],
		Fm:['1','3','3','1','1','1'],
		'F7':['1','3','1','2','1','1'],
		G:['3','2','0','0','0','3'],
		Gm:['3','5','5','3','3','3'],
		'G7':['3','2','0','0','0','1'],
		A:['x','0','2','2','2','0'],
		Am:['x','0','2','2','1','0'],
		'A7':['x','0','2','0','2','0'],
		B:['x','2','4','4','4','2'],
		Bm:['x','2','4','4','3','2'],
		'B7':['x','2','1','2','0','2']
	};

  let state = { title: '', lyrics:'', chords:{} };

  function save(){
    try{localStorage.setItem(LS_KEY, JSON.stringify(state));}catch(e){console.warn('localStorage failed',e)}
  }
  function load(){
    try{
      const raw = localStorage.getItem(LS_KEY);
      if(raw){ state = JSON.parse(raw); }
    }catch(e){console.warn('load fail',e)}
    songTitle.value = state.title || '';
    textarea.value = state.lyrics || '';
  }

  // Text size management
  function loadTextSize(){
    try{
      const saved = localStorage.getItem(LS_TEXT_SIZE_KEY);
      if(saved && ['small', 'medium', 'large'].includes(saved)){
        currentTextSize = saved;
      }
    }catch(e){console.warn('loadTextSize fail',e)}
    applyTextSize();
  }

  function saveTextSize(){
    try{localStorage.setItem(LS_TEXT_SIZE_KEY, currentTextSize);}catch(e){console.warn('saveTextSize failed',e)}
  }

  function applyTextSize(){
    unifiedEditor.classList.remove('text-small', 'text-medium', 'text-large');
    unifiedEditor.classList.add('text-' + currentTextSize);
    
    // Update label
    const labels = { small: 'A-', medium: 'A', large: 'A+' };
    textSizeLabel.textContent = labels[currentTextSize] || 'A';
  }

  function increaseTextSize(){
    const sizes = ['small', 'medium', 'large'];
    const currentIndex = sizes.indexOf(currentTextSize);
    if(currentIndex < sizes.length - 1){
      currentTextSize = sizes[currentIndex + 1];
      applyTextSize();
      saveTextSize();
    }
  }

  function decreaseTextSize(){
    const sizes = ['small', 'medium', 'large'];
    const currentIndex = sizes.indexOf(currentTextSize);
    if(currentIndex > 0){
      currentTextSize = sizes[currentIndex - 1];
      applyTextSize();
      saveTextSize();
    }
  }

  // debounce helper
  function debounce(fn,wait){let t; return (...a)=>{clearTimeout(t); t=setTimeout(()=>fn(...a),wait)}}

  // Switch to chording mode
  function switchToChordingMode(){
    isChordingMode = true;
    songTitle.classList.add('hidden');
    textarea.classList.add('hidden');
    display.classList.remove('hidden');
    btnChord.classList.add('active');
    btnLyrics.classList.remove('active');
    render();
  }

  // Switch to writing mode
  function switchToWritingMode(){
    isChordingMode = false;
    display.classList.add('hidden');
    songTitle.classList.remove('hidden');
    textarea.classList.remove('hidden');
    btnLyrics.classList.add('active');
    btnChord.classList.remove('active');
  }

  // Render lyrics into display (view mode)
  function render(){
    lyricsContent.innerHTML='';
    const text = textarea.value || '';
    const title = songTitle.value || '';
    state.lyrics = text;
    state.title = title;
    save();

    // Update title in display
    displayTitle.textContent = title || 'Untitled Song';

    if(!text.trim()){
      lyricsContent.innerHTML='<div class="muted">No lyrics yet. Switch to Lyrics mode to add lyrics.</div>';
      return;
    }

    const lines = text.split('\n');
    let tokenIndex=0;
    lines.forEach((line,li)=>{
      const lineDiv = document.createElement('div');
      lineDiv.className='line';
      
      // Check if line is a section header (starts with [ and ends with ])
      const trimmedLine = line.trim();
      if(trimmedLine.startsWith('[') && trimmedLine.endsWith(']')){
        lineDiv.classList.add('section-header');
      }

      // split by spaces but keep punctuation attached
      const parts = line.split(/(\s+)/);
      parts.forEach(part=>{
        if(/\s+/.test(part)){
          // whitespace
          const span = document.createElement('span'); span.textContent = part; lineDiv.appendChild(span); return;
        }
        const wordSpan = document.createElement('span');
        wordSpan.className='word';
        wordSpan.textContent = part;
        wordSpan.dataset.id = String(tokenIndex);

        // if chord exists show it
        const chordName = state.chords[tokenIndex];
        if(chordName){
          const chordEl = document.createElement('div');
          chordEl.className='chord removable';
          chordEl.textContent = chordName;
          chordEl.dataset.id = String(tokenIndex);
          wordSpan.appendChild(chordEl);
        }

        lineDiv.appendChild(wordSpan);
        tokenIndex++;
      });

      lyricsContent.appendChild(lineDiv);
    });
  }	// show chord selector near element (circle of fifths wheel - professional design)
	function openSelector(targetEl){
		const id = targetEl.dataset.id;
		selector.innerHTML='';
		const wheel = document.createElement('div'); wheel.className='wheel';
		
		const centerX = 160;
		const centerY = 160;
		
		// outer ring: major chords (circle of fifths)
		const outerRadius = 125;
		CHORDS_CIRCLE_OF_FIFTHS.forEach((c, idx)=>{
			const angle = (idx / CHORDS_CIRCLE_OF_FIFTHS.length) * 2 * Math.PI - Math.PI / 2;
			const x = centerX + outerRadius * Math.cos(angle);
			const y = centerY + outerRadius * Math.sin(angle);
			
			const btn = document.createElement('button'); 
			btn.textContent=c; 
			btn.type='button';
			btn.className='chord-major';
			btn.style.left = x + 'px';
			btn.style.top = y + 'px';
			btn.addEventListener('click', ()=>{ applyChord(id,c); hideSelector(); });
			wheel.appendChild(btn);
		});
		
		// middle ring: minor chords (relative minors)
		const middleRadius = 80;
		CHORDS_MINOR.forEach((c, idx)=>{
			const angle = (idx / CHORDS_MINOR.length) * 2 * Math.PI - Math.PI / 2;
			const x = centerX + middleRadius * Math.cos(angle);
			const y = centerY + middleRadius * Math.sin(angle);
			
			const btn = document.createElement('button'); 
			btn.textContent=c; 
			btn.type='button';
			btn.className='chord-minor';
			btn.style.left = x + 'px';
			btn.style.top = y + 'px';
			btn.addEventListener('click', ()=>{ applyChord(id,c); hideSelector(); });
			wheel.appendChild(btn);
		});
		
		// center remove button
		const clearBtn = document.createElement('button'); 
		clearBtn.textContent='✕'; 
		clearBtn.className='center-btn';
		clearBtn.title='Remove chord';
		clearBtn.addEventListener('click', ()=>{ removeChord(id); hideSelector(); });
		wheel.appendChild(clearBtn);
		
		selector.appendChild(wheel);

		// position wheel near clicked word (centered at 160, 160)
		const rect = targetEl.getBoundingClientRect();
		selector.style.left = (rect.left + window.scrollX - 160 + rect.width/2) + 'px';
		selector.style.top = (rect.top + window.scrollY - 160 - 20) + 'px';
		selector.classList.remove('hidden'); selector.setAttribute('aria-hidden','false');
	}
	function hideSelector(){ selector.classList.add('hidden'); selector.setAttribute('aria-hidden','true'); }

  function applyChord(id, chordName){
    state.chords[id]=chordName; save(); render();
  }
  function removeChord(id){
    delete state.chords[id]; save(); render();
  }

	// chord tooltip (diagram) show
	function showTooltip(chordName, x, y){
		tooltip.innerHTML = renderChordDiagram(chordName);
		tooltip.style.left = x + 'px';
		tooltip.style.top = y + 'px';
		tooltip.classList.remove('hidden'); tooltip.setAttribute('aria-hidden','false');
	}
	function hideTooltip(){ tooltip.classList.add('hidden'); tooltip.setAttribute('aria-hidden','true'); }

	// render a tiny chord diagram HTML
	function renderChordDiagram(name){
		const data = CHORD_DATA[name];
		if(!data) return '<div class="muted">No diagram</div>';
		// build a simple grid: show top string states and dots
		const strings = ['E','A','D','G','B','e'];
		// find lowest fret to display (min non-zero)
		let min = Infinity; let max = -Infinity;
		for(let i=0;i<6;i++){ const v = data[i]; if(v==='x' || v==='0') continue; const n=Number(v); if(!isNaN(n)){ min = Math.min(min,n); max=Math.max(max,n)} }
		if(!isFinite(min)) min=1; if(max-min<3) max = min+3;

		let html = '<div class="diagram">';
		html += `<div style="text-align:center;font-weight:700;margin-bottom:4px">${name}</div>`;
		// show string labels and open/x above
		html += '<div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px">';
		for(let i=0;i<6;i++){ const v=data[i]; html += `<div style="width:14px;text-align:center">${v==='x'? 'x' : v==='0'? 'o' : ''}</div>` }
		html += '</div>';

		// grid: 4 frets
		html += '<div style="position:relative;height:64px;border-left:1px solid #ccc;border-right:1px solid #ccc;padding:6px;">';
		// vertical strings
		for(let s=0;s<6;s++){
			const left = (s/(5))*100;
			html += `<div style="position:absolute;left:${left}%;top:6px;bottom:6px;border-left:1px solid #ddd"></div>`;
		}
		// fret lines
		const fretCount = 4; for(let f=0;f<fretCount;f++){ const top = 6 + (f/(fretCount))*56; html += `<div style="position:absolute;left:0;right:0;top:${top}px;height:1px;background:#ddd"></div>` }

		// dots
		for(let s=0;s<6;s++){
			const v = data[s];
			if(v==='x' || v==='0') continue;
			const fret = Number(v) - min + 1; // position within view
			const left = (s/(5))*100;
			const top = 6 + ((fret/fretCount)*56) - 8;
			html += `<div style="position:absolute;left:${left}%;top:${top}px;transform:translate(-50%,-50%);width:12px;height:12px;border-radius:50%;background:#111"></div>`;
		}

		html += '</div></div>';
		return html;
	}

  // event handling (only in chording mode)
	lyricsContent.addEventListener('click', (ev)=>{
		if(!isChordingMode) return; // Only allow chord interaction in chording mode
		
		const chordEl = ev.target.closest('.chord');
		if(chordEl){ 
			// single click on chord does nothing - requires double-click to delete
			ev.stopPropagation();
			return;
		}
		const wordEl = ev.target.closest('.word');
		if(wordEl){ openSelector(wordEl); }
	});	// double-click on chord to remove it (only in chording mode)
	lyricsContent.addEventListener('dblclick', (ev)=>{
		if(!isChordingMode) return;
		
		const chordEl = ev.target.closest('.chord');
		if(chordEl){ 
			const id = chordEl.dataset.id; 
			removeChord(id); 
			ev.stopPropagation();
		}
	});

	// hover for chord diagram
	lyricsContent.addEventListener('mouseover', (ev)=>{
		const chordEl = ev.target.closest('.chord');
		if(chordEl){ const id = chordEl.dataset.id; const name = state.chords[id]; if(name){ const r = chordEl.getBoundingClientRect(); showTooltip(name, r.right + 8 + window.scrollX, r.top + window.scrollY);} }
	});
	lyricsContent.addEventListener('mouseout', (ev)=>{ const related = ev.relatedTarget; if(!related || !lyricsContent.contains(related)) hideTooltip(); else if(!related.closest || !related.closest('.chord')) hideTooltip(); });

  // click outside: hide selector
  document.addEventListener('click', (ev)=>{
    if(!ev.target.closest('.word') && !ev.target.closest('.chord-selector')) hideSelector();
  });

  // Floating control buttons
  btnLyrics.addEventListener('click', ()=>{
    switchToWritingMode();
  });

  btnChord.addEventListener('click', ()=>{
    switchToChordingMode();
  });

  // autosave lyrics while typing in writing mode
  const autoSave = debounce(()=>{ state.lyrics = textarea.value; save(); }, 500);
  textarea.addEventListener('input', autoSave);

  // autosave title while typing
  const autoSaveTitle = debounce(()=>{ state.title = songTitle.value; save(); }, 500);
  songTitle.addEventListener('input', autoSaveTitle);

  // Home button - navigate to landing page
  if(btnHome){
    btnHome.addEventListener('click', ()=>{
      window.location.href = 'landing.html';
    });
  }

  // Print button - open print dialog
  if(btnPrint){
    btnPrint.addEventListener('click', ()=>{
      // Switch to chording mode to show all chords
      if(!isChordingMode){
        switchToChordingMode();
      }
      // Small delay to ensure render completes
      setTimeout(()=>{
        window.print();
      }, 100);
    });
  }

  // Text size controls
  if(btnIncreaseSize){
    btnIncreaseSize.addEventListener('click', increaseTextSize);
  }

  if(btnDecreaseSize){
    btnDecreaseSize.addEventListener('click', decreaseTextSize);
  }

  // dashboard always visible (no scroll behavior)
  // Dashboard is now always visible, so remove the scroll listener

  // initialization
  load();
  loadTextSize();
  // Start in writing mode
  switchToWritingMode();

})();
