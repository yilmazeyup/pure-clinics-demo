# EVREN daily trainings (29 Nov - 5 Dec 2026)

The owner asked (28 Nov 2026) for better skin-scan results: a model at least 10x larger than the app's
(MobileNetV3-large, 4.2M parameters), harder and better training, and at least 50 trainings a day for at least seven
days, free of charge: EVREN's GPUs with the account's credits ("Evren'den GPU kiralayabilirsin, bir ücret
ödemeyeceğim"). Nothing is paid for, ever.

## What is where

- **Data** (built 28 Nov): 8,606 FairFace faces (CC BY 4.0), 4,716 graded by two helpers (consensus labels) and 3,890
  by one; `label/face-grades*.csv`, `train/import_faces.py`, `data/prepared/face-v2` (224 px face crops).
  Agreement between the two graders (QWK): lines 0.93, pigmentation 0.82, redness 0.81, eyes 0.76, acne 0.69.
- **EVREN** (evren.ssyz.org.tr, the user's account, Chrome "Browser 2", deviceId adcef957-8e35-4d3a-9829-098b65da2c2e):
  project "Pure Clinics Huidscan" with the private datasets Huidscan Lijnen / Ogen / Roodheid / Pigment
  (gezichten), image classification, classes `<concern>-<grade>` (eyes, redness, pigmentation: 0-2; lines 0-3).
  Only training and validation people went up; Pure's own photos never go to EVREN. Sign-in is e-Devlet only:
  if EVREN asks for it, stop and ask the user to sign in.
- **Test set** (never uploaded): `data/evren-face/test.csv`, 783 faces; score with
  `.venv/bin/python train/eval_face_cls.py --yolo lines=<onnx> ... --face ../../apps/mobile/public/models/huidscan-face.onnx`.
- **Baseline to beat** (app's face model face-v1 on that test set, AUROC visible / clear, QWK): lines 0.928 / 0.960,
  0.80; eyes 0.894 / 0.933, 0.63; redness 0.847 / 0.935; pigmentation 0.851 / 0.940.
- **Mac**: `runs/face-v2-convnext-small` (ConvNeXt-Small, 49.5M parameters, ~15 min per epoch on the M1).

## The training form (learned by trial)

Coordinates in the 1504x812 screenshot frame of the EVREN tab, page https://evren.ssyz.org.tr/training.
The "Yeni Eğitim" form keeps the previous job's values (project, dataset, version switch, task, family, size,
hyperparameters, GPU); replace text fields with triple_click + cmd+a + type.
0. **Since 30 Nov the form opens empty after a page load**, in another layout: press "Son Ayarları Yükle" (loads the last
   job's settings and brings back the Genel / Hiperparametre tabs), then pick the project at (483,210) → "Pure Clinics
   Huidscan" (435,239), then the dataset. "Hesaplama Gücü" has no GPU chosen and the start button stays grey until one
   is: scroll down 10 on the Genel tab and click "Tek GPU" (~410,480). The family row is at y≈476. After that the form
   keeps its values and the coordinates below work. The confirm dialog estimates 0.34 CR a job.
1. "Yeni Eğitim" (1422,357); wait 2; scroll up 15 at (750,300).
2. Name (548,161); tags (945,161).
3. Dataset: open (747,210), option x=712, y: Lijnen 238, Ogen 262, Pigment (gezichten) 285, Roodheid (gezichten) 330
   (308 and 353 are the old "huidpatches" sets: never). The "Mevcut veri ile" switch (1072,191) must be on
   (version line ends "(otomatik versiyon)"); it stays on when the dataset changes.
4. Family: YOLO26 (441,482), YOLO11 (613,482), YOLOv8 (787,482); then size x=1012, y: Nano 475, Small 499,
   Medium 523, Large 548, XLarge 572. Changing the family resets the size to Medium: click the size again after it.
   "Başlangıç Ağırlığı (Fine-tune)" below the family can start from one of our earlier EVREN models; it is not shown
   for Nano, YOLO11 or YOLOv8 (the lower part of the form moves up, the coordinates here still work).
5. Tab "Hiperparametre" (748,110): Epoch (450,190), image size (846,190), Patience (1043,190), Seed (648,242),
   LR0 (648,383); back with tab "Genel" (490,110). K-fold is not available for classification.
6. Check with a zoom of (356,130,1146,600); start (1094,739); wait 5; confirm "Bu Ayarlarla Devam Et" (1066,738).
7. The new job is the top row of the list; "Detay" shows P/R/F1 when done.
8. **At most five jobs at a time per user** (queued ones count): with five active the form says "Aynı anda en fazla 5
   eğitim işiniz olabilir" and the start button stays grey. Watch the "Aktif" count and start the next job when a slot
   opens; a job takes about 4-14 minutes, so 50 jobs take well over an hour (28 Nov: 46 jobs in about 75 minutes).
   Keep each wait under about two minutes per tool call (longer browser batches time out).
   **30 Nov:** queued jobs can wait a long time when EVREN's GPUs are reserved (the GPU Rezervasyon calendar showed 30
   Nov and 1 Dec busy): five jobs sat at queue positions #7-#11 for 45 minutes, and as they count toward the five, no
   more could start. Check the reservation calendar before a big day.
9. **Cost**: the form's estimate (0.2-0.6 credits) is too low. Finished jobs cost 0.7-2.1 credits each (XLarge at
   224 px about 1.1-1.6, YOLOv8x up to 2.1), so a day of 50 jobs is roughly 60-80 credits.

## Each day

1. Read the leaderboard (`runs/evren-face/leaderboard.md`, git-ignored) and yesterday's jobs on EVREN (their P/R/F1).
2. Download the ONNX export of the best two or three models per concern from EVREN (model page
   https://evren.ssyz.org.tr/models/uc902aa5ae116/<job-name>, the "ONNX" button of the v1.0.0 (pytorch) version, a real
   click — a script click does nothing; ~113 MB for an XLarge; every file arrives as ~/Downloads/best.onnx, move it to
   `runs/evren-face/<job-name>.onnx` before the next). Chrome holds the second and later downloads as "Unconfirmed"
   until the owner allows automatic downloads for evren.ssyz.org.tr. Pick models from the job list
   (`runs/evren-face/jobs-<date>.csv`; LR0 0.001 suits lines and eyes, the default 0.01 pigment and redness) and score
   them, alone and averaged, with
   `train/eval_face_cls.py`. Add the numbers to the leaderboard.
3. Launch at least 50 new jobs: about half exploit (the best family/size/settings per concern with new seeds, so
   their average can be scored as an ensemble; fine-tuning from the best model), about half explore (image size 192
   or 288, 150-200 epochs, LR0 0.003 / 0.0005, YOLO11 or YOLOv8, Large vs XLarge, augmentation changes). Keep the
   credits above 300: read the balance first, count on about 1.5 credits a job (more for 200 epochs or 288 px), and
   launch fewer if the day's jobs would take it below 300 (tell the user). Five run at a time (form step 8).
4. Report to the user in Turkish, in a few lines: how many jobs ran, the best result per concern next to the app's
   baseline, and what changes tomorrow. Do not put a model into the app without the user's yes: when an ensemble
   beats the baseline clearly (AUROC and QWK), say so and ask.
