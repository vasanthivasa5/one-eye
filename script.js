const video = document.getElementById("video");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const qrResult = document.getElementById("qrResult");
const humanStatus = document.getElementById("humanStatus");
const vehicleType = document.getElementById("vehicleType");
const openBtn = document.getElementById("openBtn");
const fileInput = document.getElementById("fileInput");
const videoControls = document.getElementById("videoControls");

let model;
let cameras = [];
let currentCamera = 0;
let stream = null;

let scannedLink = "";
let isUploadedVideo = false;

// Resize canvas
function resizeCanvas() {
    canvas.width = video.videoWidth || 360;
    canvas.height = video.videoHeight || 480;
}
video.addEventListener("loadedmetadata", resizeCanvas);
window.addEventListener("resize", resizeCanvas);

// Get cameras
async function getCameras() {
    const devices = await navigator.mediaDevices.enumerateDevices();
    cameras = devices.filter(d => d.kind === "videoinput");
    startCamera();
}

// Start live camera
async function startCamera() {
    if (stream) stream.getTracks().forEach(t => t.stop());

    stream = await navigator.mediaDevices.getUserMedia({
        video: {
            deviceId: cameras[currentCamera]?.deviceId,
            facingMode: "environment",
            width: { ideal: 720 },
            height: { ideal: 1280 }
        }
    });

    video.srcObject = stream;
    isUploadedVideo = false;
    videoControls.style.display = "none";
}

// Switch camera
function switchCamera() {
    currentCamera = (currentCamera + 1) % cameras.length;
    startCamera();
}

// Upload image / video
fileInput.addEventListener("change", e => {
    const file = e.target.files[0];
    if (!file) return;

    if (stream) stream.getTracks().forEach(t => t.stop());

    if (file.type.startsWith("video")) {
        isUploadedVideo = true;
        video.srcObject = null;
        video.src = URL.createObjectURL(file);
        video.play();
        videoControls.style.display = "block";
    }

    if (file.type.startsWith("image")) {
        isUploadedVideo = false;
        videoControls.style.display = "none";

        const img = new Image();
        img.onload = () => {
            canvas.width = img.width;
            canvas.height = img.height;
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            detectObjects(canvas);
        };
        img.src = URL.createObjectURL(file);
    }
});

// Video controls
function playVideo() {
    if (isUploadedVideo) video.play();
}
function pauseVideo() {
    if (isUploadedVideo) video.pause();
}
function replayVideo() {
    if (isUploadedVideo) {
        video.currentTime = 0;
        video.play();
    }
}

// Open QR link
function openQRLink() {
    if (scannedLink) window.open(scannedLink, "_blank");
}

// Load AI model
cocoSsd.load().then(m => {
    model = m;
    detectLoop();
});

getCameras();

// Detection loop
function detectLoop() {
    if (!video.paused && !video.ended) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        detectObjects(video);
    }
    requestAnimationFrame(detectLoop);
}

// Core detection (NO SPEED)
function detectObjects(source) {
    // QR scan
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const qr = jsQR(imgData.data, canvas.width, canvas.height);

    if (qr && qr.data.startsWith("http")) {
        qrResult.innerText = qr.data;
        scannedLink = qr.data;
        openBtn.style.display = "inline-block";
    }

    model.detect(source).then(predictions => {
        humanStatus.innerText = "No";
        vehicleType.innerText = "None";

        predictions.forEach(p => {
            const [x, y, w, h] = p.bbox;

            if (p.class === "person") {
                humanStatus.innerText = "Detected";
            }

            const vehicles = [
                "car","truck","bus",
                "motorcycle","bicycle",
                "train","boat","airplane"
            ];

            if (vehicles.includes(p.class)) {
                vehicleType.innerText = p.class.toUpperCase();
            }

            ctx.strokeStyle = "lime";
            ctx.lineWidth = 2;
            ctx.strokeRect(x, y, w, h);
            ctx.fillText(p.class, x, y - 5);
        });
    });
}
