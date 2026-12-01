
import { useEffect, useRef, useState } from 'react';

type Scene = {
  sceneNumber: number;
  sceneTitle: string;
  narration: string;
  dialogue: string;
  imagePrompt: string;
  image?: string;
  imageError?: string;
};

type Story = {
  language: string;
  title: string;
  summary: string;
  characterGuide: string;
  scenes: Scene[];
};

const LANGUAGES = [
  'English', 'Telugu', 'Hindi', 'Tamil', 'Kannada',
  'Malayalam', 'Bengali', 'Marathi', 'Spanish', 'French'
];

const readLibrary = (): Story[] => {
  try {
    return JSON.parse(localStorage.getItem('storyverse-library') || '[]');
  } catch {
    return [];
  }
};

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = Infinity
) {
  if (!text) return y;

  const words = text.split(/\s+/);
  let line = '';
  let lineCount = 0;

  for (const word of words) {
    const testLine = line ? `${line} ${word}` : word;

    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      y += lineHeight;
      lineCount++;

      if (lineCount >= maxLines) return y;

      line = word;
    } else {
      line = testLine;
    }
  }

  if (line && lineCount < maxLines) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }

  return y;
}

function splitForVoice(text: string, maxLength = 4500): string[] {
  const words = text.split(/\s+/);
  const chunks: string[] = [];
  let current = '';

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;

    if (next.length > maxLength && current) {
      chunks.push(current);
      current = word;
    } else {
      current = next;
    }
  }

  if (current) chunks.push(current);

  return chunks;
}

function App() {
  const [idea, setIdea] = useState('');
  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState('Fantasy');
  const [length, setLength] = useState('Medium');
  const [languages, setLanguages] = useState<string[]>(['English']);

  const [stories, setStories] = useState<Story[]>([]);
  const [activeStory, setActiveStory] = useState(0);
  const [library, setLibrary] = useState<Story[]>(readLibrary);

  const [page, setPage] = useState<'home' | 'create' | 'library'>('home');
  const [busy, setBusy] = useState(false);
  const [videoBusy, setVideoBusy] = useState(false);
  const [voicePlayingScene, setVoicePlayingScene] = useState<number | null>(null);

  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const videoCanvas = useRef<HTMLCanvasElement>(null);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);
  const voiceStopRef = useRef(false);

  const currentStory = stories[activeStory];

  useEffect(() => {
    try {
      localStorage.setItem('storyverse-library', JSON.stringify(library));
    } catch {
      setError('Your browser storage is full. Try removing older stories.');
    }
  }, [library]);

  function toggleLanguage(language: string) {
    setLanguages(previous =>
      previous.includes(language)
        ? previous.filter(item => item !== language)
        : previous.length < 5
          ? [...previous, language]
          : previous
    );
  }

  async function generateStory() {
    if (!idea.trim()) {
      setError('Please write a story idea first.');
      return;
    }

    if (languages.length === 0) {
      setError('Please select at least one language.');
      return;
    }

    setBusy(true);
    setError('');
    setSaved(false);
    setStories([]);
    setProgress('Writing your story...');

    try {
      const response = await fetch('/api/generate-story', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea, title, genre, length, languages })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Could not create your story.');
      }

      const versions: Story[] = data.storyVersions;

      if (!versions?.length) {
        throw new Error('No story was returned.');
      }

      setStories(versions);
      setActiveStory(0);
      setProgress('Your story is ready! Creating illustrations...');

      const illustrated: Story[] = [];

      for (let i = 0; i < versions.length; i++) {
        const story = versions[i];
        const scenes: Scene[] = [];

        for (let j = 0; j < story.scenes.length; j++) {
          const scene = story.scenes[j];

          setProgress(
            `Illustrating ${story.language}: scene ${j + 1} of ${story.scenes.length}...`
          );

          try {
            const imageResponse = await fetch('/api/generate-image', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                prompt: scene.imagePrompt,
                characterGuide: story.characterGuide
              })
            });

            const imageData = await imageResponse.json();

            if (!imageResponse.ok) {
              throw new Error(imageData.error || 'Image generation failed.');
            }

            scenes.push({ ...scene, image: imageData.image });
          } catch (imageError) {
            scenes.push({
              ...scene,
              imageError: imageError instanceof Error
                ? imageError.message
                : 'Image unavailable'
            });
          }

          setStories(previous =>
            previous.map((item, index) =>
              index === i
                ? {
                    ...item,
                    scenes: [
                      ...scenes,
                      ...story.scenes.slice(j + 1)
                    ]
                  }
                : item
            )
          );
        }

        illustrated.push({ ...story, scenes });
      }

      setStories(illustrated);
      setProgress('Your illustrated story collection is ready!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      setProgress('');
    } finally {
      setBusy(false);
    }
  }

  function storyText(story: Story) {
    return [
      story.title,
      `Language: ${story.language}`,
      '',
      story.summary,
      '',
      ...story.scenes.flatMap(scene => [
        `SCENE ${scene.sceneNumber}: ${scene.sceneTitle}`,
        scene.narration,
        scene.dialogue || '',
        ''
      ])
    ].join('\n');
  }

  function downloadText(story: Story) {
    const blob = new Blob([storyText(story)], {
      type: 'text/plain;charset=utf-8'
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `${story.title.replace(/[^a-z0-9]/gi, '_')}.txt`;
    link.click();

    URL.revokeObjectURL(url);
  }

  async function copyStory(story: Story) {
    try {
      await navigator.clipboard.writeText(storyText(story));
      setProgress('Story copied to clipboard!');
    } catch {
      setError('Could not copy. Please use the download button.');
    }
  }

  function saveStories() {
    const updated = [...library];

    stories.forEach(story => {
      const alreadySaved = updated.some(
        item => item.title === story.title && item.language === story.language
      );

      if (!alreadySaved) updated.unshift(story);
    });

    setLibrary(updated);
    setSaved(true);
  }

  // Generate a voice file using the local Windows voice server.
  async function generateVoiceFile(text: string, voice: string) {
    const response = await fetch('/api/generate-voice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, voice })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Voice generation failed.');
    }

    return data.audioUrl as string;
  }

  // Individual scene playback.
  async function playSceneVoice(scene: Scene) {
    try {
      voiceStopRef.current = false;
      setError('');
      setVoicePlayingScene(scene.sceneNumber);
      setProgress(`Preparing voice for scene ${scene.sceneNumber}...`);

      if (voiceAudioRef.current) {
        voiceAudioRef.current.pause();
        voiceAudioRef.current = null;
      }

      async function speak(text: string, voice: string) {
        if (!text.trim() || voiceStopRef.current) return;

        const chunks = splitForVoice(text);

        for (const chunk of chunks) {
          if (voiceStopRef.current) return;

          const audioUrl = await generateVoiceFile(chunk, voice);

          if (voiceStopRef.current) return;

          const audio = new Audio(audioUrl);
          voiceAudioRef.current = audio;

          await new Promise<void>((resolve, reject) => {
            audio.onended = () => resolve();

            audio.onpause = () => {
              if (voiceAudioRef.current !== audio) resolve();
            };

            audio.onerror = () => reject(new Error('Could not play audio.'));

            audio.play().catch(reject);
          });
        }
      }

      await speak(scene.narration, 'narrator');

      if (!voiceStopRef.current && scene.dialogue) {
        await speak(scene.dialogue, 'male');
      }

      if (!voiceStopRef.current) {
        setProgress(`Scene ${scene.sceneNumber} voice playback completed!`);
      }

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Voice playback failed.');
    } finally {
      setVoicePlayingScene(null);
      voiceAudioRef.current = null;
    }
  }

  function stopSceneVoice() {
    voiceStopRef.current = true;

    if (voiceAudioRef.current) {
      const audio = voiceAudioRef.current;
      voiceAudioRef.current = null;
      audio.pause();
      audio.currentTime = 0;
    }

    setVoicePlayingScene(null);
    setProgress('Voice playback stopped.');
  }

  function loadImage(src: string): Promise<HTMLImageElement | null> {
    return new Promise(resolve => {
      const image = new Image();

      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = src;
    });
  }

  // Draw the scene with a gentle cinematic zoom and pan.
  function drawStoryScene(
    ctx: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
    story: Story,
    scene: Scene,
    image: HTMLImageElement | null,
    animationProgress = 0
  ) {
    const W = canvas.width;
    const H = canvas.height;

    ctx.fillStyle = '#f2e4c5';
    ctx.fillRect(0, 0, W, H);

    // Antique double border.
    ctx.strokeStyle = '#a77b42';
    ctx.lineWidth = 5;
    ctx.strokeRect(24, 24, W - 48, H - 48);

    ctx.strokeStyle = '#c6a36b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(38, 38, W - 76, H - 76);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#9a713e';
    ctx.font = '22px Georgia';
    ctx.fillText('✧  A STORYVERSE ORIGINAL TALE  ✧', W / 2, 75);

    ctx.fillStyle = '#4c3020';
    ctx.font = 'bold 38px Georgia';
    ctx.fillText(story.title, W / 2, 125, W - 130);

    // Image area with cinematic movement.
    const areaX = 100;
    const areaY = 175;
    const areaW = 1000;
    const areaH = 530;

    if (image) {
      const baseScale = Math.max(
        areaW / image.naturalWidth,
        areaH / image.naturalHeight
      );

      const zoom = 1 + animationProgress * 0.09;
      const panX = Math.sin(animationProgress * Math.PI) * 16;
      const panY = Math.cos(animationProgress * Math.PI) * 10;

      const drawW = image.naturalWidth * baseScale * zoom;
      const drawH = image.naturalHeight * baseScale * zoom;

      ctx.save();
      ctx.beginPath();
      ctx.rect(areaX, areaY, areaW, areaH);
      ctx.clip();

      ctx.shadowColor = 'rgba(65, 39, 19, 0.3)';
      ctx.shadowBlur = 15;

      ctx.drawImage(
        image,
        W / 2 - drawW / 2 + panX,
        areaY + areaH / 2 - drawH / 2 + panY,
        drawW,
        drawH
      );

      ctx.restore();

      ctx.strokeStyle = '#b18b56';
      ctx.lineWidth = 4;
      ctx.strokeRect(areaX, areaY, areaW, areaH);
    } else {
      ctx.fillStyle = '#ead6ae';
      ctx.fillRect(areaX, areaY, areaW, areaH);

      ctx.fillStyle = '#795536';
      ctx.font = '28px Georgia';
      ctx.fillText('Illustration unavailable for this scene', W / 2, 430);
    }

    let textY = 765;

    ctx.fillStyle = '#a4773e';
    ctx.font = 'bold 21px Georgia';
    ctx.fillText(`CHAPTER ${scene.sceneNumber}`, W / 2, 750);

    ctx.fillStyle = '#4c3020';
    ctx.font = 'bold 32px Georgia';
    ctx.fillText(scene.sceneTitle, W / 2, textY, W - 130);

    textY += 55;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#513a29';
    ctx.font = '23px Georgia';

    textY = wrapText(
      ctx,
      scene.narration,
      105,
      textY,
      W - 210,
      34,
      10
    );

    if (scene.dialogue) {
      textY += 12;

      ctx.fillStyle = '#8a6236';
      ctx.font = 'italic 23px Georgia';

      wrapText(
        ctx,
        `“${scene.dialogue}”`,
        120,
        textY,
        W - 240,
        34,
        5
      );
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#98764e';
    ctx.font = '17px Georgia';

    ctx.fillText(
      `${story.language}  •  Scene ${scene.sceneNumber} of ${story.scenes.length}`,
      W / 2,
      H - 55
    );
  }

  // Generate and decode audio clips for video recording.
  async function prepareVoiceBuffers(
    audioContext: AudioContext,
    text: string,
    voice: string
  ): Promise<AudioBuffer[]> {
    if (!text.trim()) return [];

    const chunks = splitForVoice(text);
    const buffers: AudioBuffer[] = [];

    for (const chunk of chunks) {
      const audioUrl = await generateVoiceFile(chunk, voice);

      const audioResponse = await fetch(audioUrl);

      if (!audioResponse.ok) {
        throw new Error('Could not download generated voice audio.');
      }

      const audioData = await audioResponse.arrayBuffer();
      const audioBuffer = await audioContext.decodeAudioData(audioData);

      buffers.push(audioBuffer);
    }

    return buffers;
  }

  // Gentle generated background tones.
  function startBackgroundMusic(
    audioContext: AudioContext,
    destination: AudioNode,
    startTime: number,
    endTime: number
  ) {
    const oscillators: OscillatorNode[] = [];

    const notes = [
      { frequency: 110, volume: 0.012 },
      { frequency: 164.81, volume: 0.008 },
      { frequency: 220, volume: 0.004 }
    ];

    notes.forEach(note => {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      oscillator.type = 'sine';
      oscillator.frequency.value = note.frequency;

      gain.gain.value = note.volume;

      oscillator.connect(gain);
      gain.connect(destination);

      oscillator.start(startTime);
      oscillator.stop(endTime);

      oscillators.push(oscillator);
    });

    return oscillators;
  }

  // Small bell sound at each scene transition.
  function scheduleSceneChime(
    audioContext: AudioContext,
    destination: AudioNode,
    time: number
  ) {
    [660, 880].forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;

      const start = time + index * 0.12;

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.025, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.8);

      oscillator.connect(gain);
      gain.connect(destination);

      oscillator.start(start);
      oscillator.stop(start + 0.85);
    });
  }

  async function animateScene(
    ctx: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
    story: Story,
    scene: Scene,
    image: HTMLImageElement | null,
    duration: number
  ) {
    const start = performance.now();

    await new Promise<void>(resolve => {
      function frame() {
        const elapsed = performance.now() - start;
        const progress = Math.min(elapsed / duration, 1);

        drawStoryScene(
          ctx,
          canvas,
          story,
          scene,
          image,
          progress
        );

        if (progress < 1) {
          requestAnimationFrame(frame);
        } else {
          resolve();
        }
      }

      requestAnimationFrame(frame);
    });
  }

  // Complete slideshow video with voice, ambient music and scene chimes.
  async function downloadVideo(story: Story) {
    const canvas = videoCanvas.current;

    if (!canvas) return;

    if (!window.MediaRecorder || !canvas.captureStream) {
      setError('Video recording is not supported in this browser.');
      return;
    }

    if (!story.scenes.length) {
      setError('There are no scenes available.');
      return;
    }

    setError('');
    setVideoBusy(true);

    let audioContext: AudioContext | null = null;
    let combinedStream: MediaStream | null = null;
    let recorder: MediaRecorder | null = null;

    try {
      // Unlock audio while the user is clicking the download button.
      audioContext = new AudioContext();
      await audioContext.resume();

      const audioDestination = audioContext.createMediaStreamDestination();

      // Send the generated audio to speakers and the video recording.
      const outputGain = audioContext.createGain();
      outputGain.gain.value = 1;

      outputGain.connect(audioContext.destination);
      outputGain.connect(audioDestination);

      setProgress('Preparing story illustrations...');

      const images = await Promise.all(
        story.scenes.map(scene =>
          scene.image ? loadImage(scene.image) : Promise.resolve(null)
        )
      );

      const ctx = canvas.getContext('2d');

      if (!ctx) {
        throw new Error('Canvas is unavailable.');
      }

      // Generate voice audio for every scene.
      const sceneAudio: AudioBuffer[][] = [];
      const sceneDurations: number[] = [];

      for (let i = 0; i < story.scenes.length; i++) {
        const scene = story.scenes[i];

        setProgress(
          `Generating narrator and dialogue audio: scene ${i + 1} of ${story.scenes.length}...`
        );

        const narrationBuffers = await prepareVoiceBuffers(
          audioContext,
          scene.narration || '',
          'narrator'
        );

        const dialogueBuffers = await prepareVoiceBuffers(
          audioContext,
          scene.dialogue || '',
          'male'
        );

        const buffers = [
          ...narrationBuffers,
          ...dialogueBuffers
        ];

        sceneAudio.push(buffers);

        const spokenDuration = buffers.reduce(
          (total, buffer) => total + buffer.duration + 0.2,
          0
        );

        sceneDurations.push(Math.max(7, spokenDuration + 1.2));
      }

      setProgress('Mixing voice, music and sound effects...');

      // Schedule the audio clips.
      const baseTime = audioContext.currentTime + 0.7;
      let sceneOffset = 0;

      for (let i = 0; i < sceneAudio.length; i++) {
        let clipOffset = 0;

        for (const buffer of sceneAudio[i]) {
          const source = audioContext.createBufferSource();

          source.buffer = buffer;
          source.connect(outputGain);

          source.start(baseTime + sceneOffset + clipOffset);

          clipOffset += buffer.duration + 0.2;
        }

        if (i > 0) {
          scheduleSceneChime(
            audioContext,
            outputGain,
            baseTime + sceneOffset
          );
        }

        sceneOffset += sceneDurations[i];
      }

      const totalDuration = sceneDurations.reduce(
        (total, duration) => total + duration,
        0
      );

      startBackgroundMusic(
        audioContext,
        outputGain,
        baseTime,
        baseTime + totalDuration + 1
      );

      // Combine canvas video and generated audio tracks.
      const videoStream = canvas.captureStream(30);

      combinedStream = new MediaStream([
        ...videoStream.getVideoTracks(),
        ...audioDestination.stream.getAudioTracks()
      ]);

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : 'video/webm';

      recorder = new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: 4500000
      });

      const chunks: BlobPart[] = [];

      recorder.ondataavailable = event => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      recorder.onerror = () => {
        setError('Video recording failed. Please try again.');
        setVideoBusy(false);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder?.mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = url;
        link.download = `${story.title.replace(/[^a-z0-9]/gi, '_')}.webm`;
        link.click();

        setTimeout(() => URL.revokeObjectURL(url), 3000);

        combinedStream?.getTracks().forEach(track => track.stop());

        audioContext?.close();

        setVideoBusy(false);
        setProgress('Your narrated story video has been downloaded!');
      };

      drawStoryScene(ctx, canvas, story, story.scenes[0], images[0], 0);

      recorder.start();

      // Animate every scene while its audio plays.
      for (let i = 0; i < story.scenes.length; i++) {
        setProgress(
          `Recording cinematic scene ${i + 1} of ${story.scenes.length}...`
        );

        await animateScene(
          ctx,
          canvas,
          story,
          story.scenes[i],
          images[i],
          sceneDurations[i] * 1000
        );
      }

      recorder.stop();

    } catch (err) {
      combinedStream?.getTracks().forEach(track => track.stop());

      if (audioContext && audioContext.state !== 'closed') {
        await audioContext.close();
      }

      setVideoBusy(false);

      setError(
        err instanceof Error ? err.message : 'Video export failed.'
      );

      setProgress('');
    }
  }

  function openLibraryStory(story: Story) {
    setStories([story]);
    setActiveStory(0);
    setPage('create');
    setProgress('Opened from your library.');
    setError('');
  }

  return (
    <div className="app-shell">
      <canvas
        ref={videoCanvas}
        width={1200}
        height={1400}
        className="hidden-canvas"
      />

      <header className="topbar">
        <button className="brand" onClick={() => setPage('home')}>
          <span className="brand-icon">✦</span>
          <span>STORYVERSE <small>AI STORY STUDIO</small></span>
        </button>

        <nav>
          <button onClick={() => setPage('home')}>Home</button>
          <button onClick={() => setPage('create')}>Create Story</button>
          <button onClick={() => setPage('library')}>My Library</button>
        </nav>
      </header>

      <main>
        {page === 'home' && (
          <section className="hero">
            <div className="hero-copy">
              <span className="eyebrow">✧ YOUR OWN WORLD OF WONDER ✧</span>

              <h1>
                Every story<br />
                begins with <em>you.</em>
              </h1>

              <p>
                Turn your imagination into beautifully illustrated stories.
                Discover magical worlds, unforgettable characters and stories
                in the language you love.
              </p>

              <button
                className="primary-button"
                onClick={() => setPage('create')}
              >
                Begin Your Story <span>→</span>
              </button>

              <div className="hero-note">
                A little imagination. A whole universe.
              </div>
            </div>

            <div className="hero-art">
              <div className="sun-glow" />
              <div className="book-emoji">📖</div>
              <div className="floating-star star-one">✦</div>
              <div className="floating-star star-two">✧</div>
              <div className="art-caption">Once upon a time...</div>
            </div>
          </section>
        )}

        {page === 'create' && (
          <section className="workspace">
            <div className="section-heading">
              <span className="eyebrow">THE STORY WORKSHOP</span>
              <h1>Craft your own <em>tale</em></h1>
              <p>Give us a little idea. Let the magic unfold.</p>
            </div>

            <div className="creator-card">
              <label>What is your story about?</label>

              <textarea
                value={idea}
                onChange={event => setIdea(event.target.value)}
                placeholder="Example: A little girl discovers a secret garden where forgotten stars come alive..."
                rows={4}
              />

              <div className="form-grid">
                <div>
                  <label>Story title (optional)</label>

                  <input
                    value={title}
                    onChange={event => setTitle(event.target.value)}
                    placeholder="Give your story a name"
                  />
                </div>

                <div>
                  <label>Genre</label>

                  <select
                    value={genre}
                    onChange={event => setGenre(event.target.value)}
                  >
                    {[
                      'Fantasy', 'Adventure', 'Friendship', 'Fairy Tale',
                      'Mystery', 'Family', 'Inspirational', 'Romance',
                      'Moral Story'
                    ].map(item => <option key={item}>{item}</option>)}
                  </select>
                </div>

                <div>
                  <label>Story length</label>

                  <select
                    value={length}
                    onChange={event => setLength(event.target.value)}
                  >
                    <option>Short</option>
                    <option>Medium</option>
                    <option>Long</option>
                  </select>
                </div>
              </div>

              <label>Choose story language(s) — up to 5</label>

              <div className="language-grid">
                {LANGUAGES.map(language => (
                  <button
                    key={language}
                    className={
                      languages.includes(language) ? 'language active' : 'language'
                    }
                    onClick={() => toggleLanguage(language)}
                    type="button"
                  >
                    {languages.includes(language) ? '✓ ' : '+ '}
                    {language}
                  </button>
                ))}
              </div>

              <button
                className="primary-button generate-button"
                onClick={generateStory}
                disabled={busy}
              >
                {busy ? 'Creating your magic...' : '✧ Create My Story ✧'}
              </button>

              {progress && <p className="status-message">{progress}</p>}
              {error && <p className="error-message">{error}</p>}
            </div>

            {stories.length > 0 && (
              <section className="results">
                <div className="section-heading">
                  <span className="eyebrow">YOUR CREATION</span>
                  <h2>{currentStory?.title}</h2>
                  <p>{currentStory?.summary}</p>
                </div>

                {stories.length > 1 && (
                  <div className="version-tabs">
                    {stories.map((story, index) => (
                      <button
                        key={story.language}
                        className={
                          activeStory === index ? 'version active' : 'version'
                        }
                        onClick={() => setActiveStory(index)}
                      >
                        {story.language}
                      </button>
                    ))}
                  </div>
                )}

                {currentStory && (
                  <>
                    <div className="story-actions">
                      <button onClick={saveStories} disabled={saved}>
                        {saved ? '✓ Saved to Library' : '♡ Save Story'}
                      </button>

                      <button onClick={() => downloadText(currentStory)}>
                        ↓ Download Text
                      </button>

                      <button onClick={() => copyStory(currentStory)}>
                        Copy Story
                      </button>

                      <button
                        onClick={() => downloadVideo(currentStory)}
                        disabled={videoBusy}
                      >
                        {videoBusy ? 'Creating Video...' : '▶ Download Narrated Video'}
                      </button>
                    </div>

                    <div className="story-summary">
                      <span className="eyebrow">
                        A TALE IN {currentStory.language.toUpperCase()}
                      </span>

                      <h2>{currentStory.title}</h2>
                      <p>{currentStory.summary}</p>
                    </div>

                    <div className="scene-list">
                      {currentStory.scenes.map(scene => (
                        <article className="scene-card" key={scene.sceneNumber}>
                          <div className="scene-image">
                            {scene.image ? (
                              <img src={scene.image} alt={scene.sceneTitle} />
                            ) : (
                              <div className="image-placeholder">
                                <span>✧</span>
                                <p>
                                  {scene.imageError
                                    ? 'Illustration unavailable'
                                    : 'Illustration is being prepared...'}
                                </p>
                              </div>
                            )}
                          </div>

                          <div className="scene-copy">
                            <span className="eyebrow">
                              CHAPTER {scene.sceneNumber}
                            </span>

                            <h3>{scene.sceneTitle}</h3>

                            <p>{scene.narration}</p>

                            <div className="voice-controls">
                              <button
                                className="primary-button"
                                onClick={() => playSceneVoice(scene)}
                                disabled={voicePlayingScene !== null}
                              >
                                {voicePlayingScene === scene.sceneNumber
                                  ? '♫ Playing...'
                                  : '♫ Listen to Scene'}
                              </button>

                              {voicePlayingScene === scene.sceneNumber && (
                                <button onClick={stopSceneVoice}>
                                  Stop Audio
                                </button>
                              )}
                            </div>

                            {scene.dialogue && (
                              <blockquote>“{scene.dialogue}”</blockquote>
                            )}
                          </div>
                        </article>
                      ))}
                    </div>

                    <p className="status-message">
                      Video includes narrator voice, dialogue voice,
                      gentle ambient tones and scene-transition chimes.
                    </p>
                  </>
                )}
              </section>
            )}
          </section>
        )}

        {page === 'library' && (
          <section className="workspace">
            <div className="section-heading">
              <span className="eyebrow">YOUR PRIVATE COLLECTION</span>
              <h1>My story <em>library</em></h1>
              <p>All the tales you've saved, gathered in one place.</p>
            </div>

            {library.length === 0 ? (
              <div className="empty-library">
                <div>📚</div>
                <h2>Your bookshelf is waiting</h2>
                <p>Create a story and save it here for later.</p>

                <button
                  className="primary-button"
                  onClick={() => setPage('create')}
                >
                  Create a Story
                </button>
              </div>
            ) : (
              <div className="library-grid">
                {library.map((story, index) => (
                  <article
                    className="library-card"
                    key={`${story.title}-${story.language}-${index}`}
                  >
                    <span className="eyebrow">{story.language}</span>
                    <h3>{story.title}</h3>
                    <p>{story.summary}</p>

                    <div className="library-actions">
                      <button onClick={() => openLibraryStory(story)}>
                        Read Story
                      </button>

                      <button onClick={() => downloadText(story)}>
                        Download
                      </button>

                      <button
                        onClick={() =>
                          setLibrary(previous =>
                            previous.filter((_, i) => i !== index)
                          )
                        }
                      >
                        Remove
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <footer>
        <div className="footer-mark">✦ STORYVERSE AI ✦</div>
        <p>Where imagination finds its words.</p>
        <small>Made for dreamers, storytellers and curious hearts.</small>
      </footer>
    </div>
  );
}

export default App;
