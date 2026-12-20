# Señómetro

**Reads truco señas from your face. Live, in your browser. No peeking at your partner required.**

Every time I played truco with friends, the same thing happened: someone didn't know the señas, or knew a completely different set ("wait, the wink is the ace of *what*?"). So I made Señómetro: one standard page where everyone learns the same señas and can practise them until they're automatic. I'd also been wanting to build something with face recognition, and the two ideas met at the table.

It uses the classic señas, and if your table plays different ones, you can teach it yours. It learns *your* face in about 30 seconds and tells you which card you're signalling.

![The nine señas, performed by the app's demo face](docs/senas.png)

## En castellano

Hice Señómetro porque cada vez que jugaba al truco con amigos, alguno no se sabía las señas o jugaba con otras. Entonces se me ocurrió armar una página estándar para que todos usemos las mismas. Además tenía ganas de hacer algo con reconocimiento facial, y así nació: le enseñás tu cara, practicás las señas y, si querés, le leés la mano a tu compañero (con la cámara, no espiando). Todo corre en tu navegador: tu cara no sale de tu compu.

## How I built it

With AI as a pair programmer. My part: testing it on my own face (which is how the "unknown face" bug and the over-eager envido showed up), deciding what to fix and tune, and pushing the design until it felt like a real truco table.

## What it does

- **Calibrate:** it asks for each seña, you hold it for a second and a half, and it learns what that looks like on your face.
- **Practise:** it deals you a card and you have 4.5 seconds to make its seña. Hits go to "nosotros", misses to "ellos", like a real score pad. At the end you get your accuracy, your reaction time and a confusion matrix, so you know exactly which señas you keep mixing up.
- **Read señas:** point the camera at your partner. It collects the cards they signal during a hand, flags envido, and tells you what to do ("¡Quiero retruco!").
- **Demo mode, no camera:** a cartoon face makes the señas for you, so anyone can try it without turning on their webcam. The classifier has no idea the face is fake.
- Spanish and English, with a layout that works on phones. **Nothing leaves your computer:** the face model runs in the browser and your calibration stays in your browser's local storage.

### The look

The page is a truco table in a Buenos Aires bodegón. The camera sits in a frame inspired by *fileteado porteño*, the city's ornamental sign-painting style. The three modes are the three cards of a truco hand: pick one and it lifts out of the fan. Practice scores go on a paper score pad as matchstick tallies in groups of five, which is how truco is actually scored ("nosotros" for hits, "ellos" for misses), and games are played "a 15" or "a 30". What the classifier sees is chalked on a bar chalkboard.

| Read señas | Practise |
| --- | --- |
| ![Read mode: two sevens and an ace collected in a hand](docs/read-mode.png) | ![Practice results with a confusion matrix](docs/practice-mode.png) |

## How it works

```mermaid
flowchart LR
  A[Webcam frame] --> B[MediaPipe Face Landmarker]
  B --> C[43 blendshapes + head roll]
  C --> D[k-nearest neighbours trained on your calibration]
  D --> E[Temporal filter: majority vote + 300 ms hold]
  E --> F[Seña event]
```

1. **Face to numbers.** [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) gives 52 *blendshapes* per frame: scores from 0 to 1 for things like `browInnerUp`, `eyeBlinkLeft` or `mouthPucker`, plus a 4×4 head transform. [`features.js`](src/features.js) turns that into a 44-number vector.
2. **Numbers to a seña.** [`classifier.js`](src/classifier.js) is a k-nearest-neighbours classifier (k = 7, distance-weighted) trained on the frames you recorded during calibration.
3. **Frames to events.** [`detector.js`](src/detector.js) smooths the per-frame guesses and only fires an event when a seña is actually held.

### Design decisions

- **Calibration instead of hand-tuned thresholds.** Faces differ: one person's resting face is another's raised eyebrows. Left and right are ambiguous too (mirrored video, MediaPipe's naming, people wink with either eye). Recording your own señas makes both problems disappear. It also means a table with different señas can teach the app its own.
- **Gaze is dropped.** The eight `eyeLook*` blendshapes describe where you're looking, which is not a seña. Keeping them only added noise.
- **Head roll is added, head pitch isn't.** Envido is "tilt your head", which no blendshape captures, so roll is extracted from the transform matrix. Pitch was left out because it mostly measures posture (leaning in, looking down at your cards).
- **Z-scored features with a floor.** Each feature is scaled by its spread during calibration, with a minimum standard deviation of 0.05 for blendshapes and 0.12 rad (about 7°) for head roll. Without the floor, a feature that barely moved during a 1.5-second recording would turn the normal drift of a real face (light, distance, posture) into huge distances.
- **"Unknown" is a valid answer, but a rare one.** A frame only counts as unknown when it's further from every calibration sample than the señas are from each other (or 3× the spread inside a seña, if that's larger). The first version measured "typical" distance between neighbouring calibration frames instead, but webcam frames 33 ms apart are nearly identical, so the threshold came out tiny and any change in posture read as unknown. The simulated test faces had independent noise per frame, so they hid the bug; there's now a regression test that simulates correlated frames and posture drift.
- **Blinks aren't señas.** A natural blink looks exactly like "close both eyes" for 100 to 150 ms. The detector takes a majority vote over the last 7 frames and requires a seña to be held for 300 ms, which filters blinks out (there's a test for it). Envido needs a longer hold (650 ms), because people tilt their heads all the time while playing.
- **Simulated faces.** [`synthetic.js`](src/synthetic.js) produces fake results shaped exactly like MediaPipe's. They power both the test suite and the demo mode, so the whole pipeline can be tested without a camera.

## Run it

It's plain HTML and JavaScript modules: no build step and no dependencies.

```bash
git clone <this repo>
cd senometro
npm start            # or: python3 -m http.server 8000
```

Open the address it prints. Browsers only allow the camera on `localhost` or `https`, so opening `index.html` directly from disk won't work.

**Deploy to GitHub Pages:** in the repo, go to Settings → Pages → Deploy from a branch → `main`, root folder. That's it.

**Self-hosting the model (optional):** the face model loads from Google's CDN. To serve it yourself, download [`face_landmarker.task`](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task) into a `models/` folder; the app falls back to it automatically.

## Tests

```bash
npm test
```

41 tests using Node's built-in test runner (Node 20+), no install needed. GitHub Actions runs them on every push. They cover:

- the classifier telling all ten señas apart on fresh frames, still working when señas are made weaker than during calibration, never confusing the two sevens, rejecting faces it wasn't taught, and coping with real-webcam conditions (near-identical calibration frames followed by a change in posture);
- the detector firing once per held seña, ignoring blinks and low-confidence frames, and surviving single flickering frames;
- head-angle maths (round trip through the transform matrix), practice scoring, the matchstick tally, and the hand-reading rules;
- an end-to-end run where a simulated hand (ace of swords, a blink, a three, envido) goes through features → classifier → detector and comes out as exactly those three señas.

The accuracy numbers in the tests come from simulated faces. Real accuracy depends on your camera and lighting; the practice mode exists to measure it.

## Project structure

```text
index.html          page layout
css/style.css       styles (bodegón table, fileteado frame, score pad, chalkboard)
src/
  app.js            wires the camera, classifier and the three modes together
  camera.js         webcam + MediaPipe loading, with GPU→CPU and model fallbacks
  demo.js           the cartoon face used in demo mode
  features.js       MediaPipe result → feature vector, head angles
  classifier.js     k-NN with z-scoring, rejection, save/load
  detector.js       temporal smoothing and seña events
  practice.js       practice rounds, scoring, confusion matrix
  reading.js        "read señas" hand logic and verdicts
  anotador.js       truco score pad: matchstick tallies in groups of five
  senas.js          the catalogue of señas
  cards.js          Spanish-deck cards drawn as SVG
  synthetic.js      simulated faces for tests and demo
  i18n.js           Spanish / English strings
test/               node:test suites
```

## Prior work and sources

- Castillo, Avendaño and Goussies built a truco-seña recogniser at the Universidad de Buenos Aires using motion templates: [*An Human-Computer Interface Using Facial Gestures for the Game of Truco*](https://doi.org/10.1007/978-3-642-33275-3_34) (Springer, 2012). Señómetro takes a different route: a pretrained face-landmark model, per-user calibration instead of a training dataset, and everything running in the browser.
- The señas follow the Buenos Aires tourism board's [truco guide](https://turismo.buenosaires.gob.ar/es/article/%C2%A1quiero-retruco). They vary between tables, which is one more reason the app learns yours.

## What's next

- Partner mode: two players on two devices, with señas sent only to your partner.
- Envido points as señas (how many points you have, not just "I have envido").
- Compare k-NN against logistic regression with leave-one-out cross-validation on real calibration data.
- Export practice history as CSV and track improvement over time.

## License

MIT
