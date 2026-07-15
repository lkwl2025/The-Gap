// Data Algorithm - THE GAP (Ultimate Masterpiece)
// Optimization: Memory Leak Fixed (Vector GC eliminated)
// Quality: Native Pixel Density & Full 360 Culling Disabled (Max Visuals)

let dandelionHead; 
let myFont, scratchGraphics; 
let intersectionCache = {};
let globalWind = false; 

let currentUser = null; 

let dataArchive = {};
let today = new Date();
let REAL_YEAR = today.getFullYear();
let REAL_MONTH = today.getMonth() + 1; 
let REAL_DAY = today.getDate();
let todayString = `${REAL_YEAR}-${REAL_MONTH}-${REAL_DAY}`;

let viewDate = { year: REAL_YEAR, month: REAL_MONTH };
let selectedDate = null; 
let pressX, pressY;
let isDraggingCanvas = false; 

let currentOriginalText = "";

let gDriftX = 0, gDriftY = 0, gDriftZ = 0;
let panX = 0, panY = 0;
let targetPanX = 0, targetPanY = 0;

let globalScale = 1.0;
let targetGlobalScale = 1.0;
let popScale = 2.2;
let targetPopScale = 2.2;

function preload() {
    myFont = loadFont('font5.ttf'); 
}

function setup() {
    let canvas = createCanvas(windowWidth, windowHeight, WEBGL);
    canvas.parent(document.body);
    imageMode(CENTER);

    scratchGraphics = createGraphics(40, 40);
    scratchGraphics.pixelDensity(1);
    scratchGraphics.textFont(myFont);
    scratchGraphics.textSize(16); 
    scratchGraphics.textAlign(CENTER, CENTER);

    textFont(myFont);
    textSize(16); 
    textAlign(CENTER, CENTER);
    
    generateSampleData();
    dandelionHead = new DandelionHead(dataArchive); 
    
    initWebEvents();
}

let rotX = 0, rotY = 0;

function draw() {
    if (!currentUser) { background(5, 8, 14); return; }

    background(5, 8, 14); 
    drawingContext.depthMask(false);
    
    gDriftX = sin(frameCount * 0.002) * 80;
    gDriftY = cos(frameCount * 0.0025) * 60;
    gDriftZ = sin(frameCount * 0.0015) * 50;

    panX = lerp(panX, targetPanX, 0.1);
    panY = lerp(panY, targetPanY, 0.1);

    targetGlobalScale = constrain(targetGlobalScale, 0.2, 4.0);
    globalScale = lerp(globalScale, targetGlobalScale, 0.08);

    targetPopScale = constrain(targetPopScale, 1.0, 6.0); 
    popScale = lerp(popScale, targetPopScale, 0.08);
    
    if (mouseIsPressed && isDraggingCanvas) {
        if (dandelionHead && dandelionHead.selectedIndex !== -1) {
            let popCenterX = width / 2;
            let popCenterY = height / 2; 
            let dPop = dist(mouseX, mouseY, popCenterX, popCenterY);
            
            if (dPop < 150 * popScale) {
                dandelionHead.selectedRotY += (mouseX - pmouseX) * 0.01;
                dandelionHead.selectedRotX += (mouseY - pmouseY) * 0.01;
            } else {
                targetPanX += mouseX - pmouseX;
                targetPanY += mouseY - pmouseY;
            }
        } else {
            let dCenter = dist(mouseX, mouseY, width / 2 + panX + gDriftX, height / 2 + panY + gDriftY);
            if (dCenter > 280 * globalScale) {
                targetPanX += mouseX - pmouseX;
                targetPanY += mouseY - pmouseY;
            } else {
                rotY += (mouseX - pmouseX) * 0.005;
                rotX += (mouseY - pmouseY) * 0.005;
            }
        }
    } else if (!mouseIsPressed) {
        rotY += 0.0005 + noise(frameCount * 0.002) * 0.001; 
    }

    ambientLight(255);

    push();
    translate(panX + gDriftX, panY + gDriftY, gDriftZ);
    scale(globalScale);
    rotateY(rotY);
    rotateX(rotX);
    if (dandelionHead) {
        dandelionHead.updateAnimation(); 
        dandelionHead.displayStems(); 
    }
    pop();

    if (dandelionHead) {
        dandelionHead.displayNodes(rotX, rotY, globalScale, panX, panY, gDriftX, gDriftY, gDriftZ);
    }

    let selectedInfo = dandelionHead ? dandelionHead.getSelectedInfo() : null;
    if (selectedInfo) updateHUD(selectedInfo.data, selectedInfo.day);
    else hideHUD();

    if (typeof window.currentPopDay === 'undefined') window.currentPopDay = -2;
    let popDay = -1;
    if (dandelionHead && dandelionHead.selectedIndex !== -1) {
        popDay = dandelionHead.archivedNodes[dandelionHead.selectedIndex].day;
    }
    
    if (window.currentPopDay !== popDay) {
        window.currentPopDay = popDay;
        document.querySelectorAll('.cal-dot').forEach(el => {
            let d = parseInt(el.getAttribute('data-day'));
            if (d === popDay) {
                el.style.boxShadow = '0 0 12px 2px rgba(180, 240, 130, 0.8)';
                el.style.transform = 'scale(1.25)';
                el.style.border = '2px solid #b4f082';
                el.style.color = '#b4f082';
                el.style.zIndex = '10';
            } else {
                el.style.boxShadow = '';
                el.style.transform = '';
                el.style.border = '';
                el.style.color = '';
                el.style.zIndex = '';
            }
        });
    }
}

function mousePressed(event) { 
    if (event && event.target && event.target.tagName !== 'CANVAS') {
        isDraggingCanvas = false;
        return;
    }
    isDraggingCanvas = true;
    pressX = mouseX; 
    pressY = mouseY; 
}

function mouseReleased(event) {
    if (!isDraggingCanvas) return; 
    if (event && event.target && event.target.tagName !== 'CANVAS') return; 

    if (dist(pressX, pressY, mouseX, mouseY) < 10) {
        let mainUi = document.getElementById('main-ui');
        if (dandelionHead && mainUi && !mainUi.classList.contains('hidden')) {
            dandelionHead.checkClick(rotX, rotY, globalScale);
        }
    }
    isDraggingCanvas = false;
}

class DandelionHead {
    constructor(data) {
        this.rawData = data;
        this.viewYear = REAL_YEAR;
        this.viewMonth = REAL_MONTH;
        this.archivedNodes = [];
        this.selectedIndex = -1; 
        this.selectedRotX = 0; 
        this.selectedRotY = 0; 
        this.focusLerp = 0; 
        this.buildHeadSphere(this.viewYear, this.viewMonth);
    }

    buildHeadSphere(y, m) {
        this.viewYear = y; this.viewMonth = m;
        this.archivedNodes = []; this.selectedIndex = -1; 
        this.selectedRotX = 0; this.selectedRotY = 0;
        this.focusLerp = 0;
        if(!this.rawData[y] || !this.rawData[y][m]) return;
        
        let monthData = this.rawData[y][m];
        let availableData = [];
        for (let d = 1; d <= 31; d++) {
            if (monthData[d]) availableData.push({ data: monthData[d], day: d });
        }
        if (availableData.length === 0) return;

        let seedsPerDay = 2; 
        let numNodes = availableData.length * seedsPerDay; 
        let phi = (1 + sqrt(5)) / 2; 
        let headRadius = 260; 

        for (let i = 0; i < numNodes; i++) {
            let z = 1 - (2 * i) / (max(2, numNodes) - 1);
            let rAtZ = sqrt(1 - z * z);
            let theta = TWO_PI * i / phi;
            let px = rAtZ * cos(theta) * headRadius;
            let py = rAtZ * sin(theta) * headRadius;
            let pz = z * headRadius;

            let dataObj = availableData[floor(i / seedsPerDay)];
            this.archivedNodes.push(new ArchivedNode(dataObj.data, px, py, pz, dataObj.day, i));
        }
    }

    checkClick(rx, ry, currentScale) {
        let hIndex = -1; let minDist = Infinity;
        for (let i = 0; i < this.archivedNodes.length; i++) {
            if (this.selectedIndex !== -1 && i !== this.selectedIndex) continue;

            let node = this.archivedNodes[i];
            let sx = node.swayPosX * currentScale;
            let sy = node.swayPosY * currentScale;
            let sz = node.swayPosZ * currentScale;

            let y1 = sy * cos(rx) - sz * sin(rx);
            let z1 = sy * sin(rx) + sz * cos(rx);
            let x2 = sx * cos(ry) + z1 * sin(ry);

            let startX = x2 + panX + gDriftX;
            let startY = y1 + panY + gDriftY;

            let curPx = lerp(startX, 0, node.popLerp);
            let curPy = lerp(startY, 0, node.popLerp);
            
            let curScale = lerp(currentScale, popScale, node.popLerp);

            let finalX = curPx + width / 2;
            let finalY = curPy + height / 2;
            
            let d = dist(mouseX, mouseY, finalX, finalY);
            if (d < 50 * curScale && d < minDist) { minDist = d; hIndex = i; }
        }
        
        if (hIndex !== -1) {
            if (this.selectedIndex === hIndex) {
                this.selectedIndex = -1;
            } else {
                this.selectedIndex = hIndex;
                this.selectedRotX = 0; 
                this.selectedRotY = 0; 
                targetPopScale = 2.2; 
                popScale = 2.2;
            }
        } else { 
            this.selectedIndex = -1; 
        }
    }

    updateAnimation() {
        if (globalWind) this.selectedIndex = -1; 
        let isAnySelected = (this.selectedIndex !== -1);
        this.focusLerp = lerp(this.focusLerp, isAnySelected ? 1.0 : 0.0, 0.08);

        for (let i = 0; i < this.archivedNodes.length; i++) {
            this.archivedNodes[i].calculateSway(); 
            this.archivedNodes[i].updatePopOut(i === this.selectedIndex, isAnySelected);
        }
    }

    displayStems() {
        let stemGlobalAlpha = 1.0 - this.focusLerp; 

        if (stemGlobalAlpha > 0.01) {
            push();
            noFill();
            stroke(160, 220, 110, 190 * stemGlobalAlpha); 
            strokeWeight(5 / globalScale);
            
            let stemLen = 700;
            let stSwayX = (noise(frameCount * 0.002) - 0.5) * 150;
            let stSwayZ = (noise(frameCount * 0.002 + 100) - 0.5) * 150;
            if (globalWind) stSwayX += 150;

            bezier(0, 0, 0, 
                   stSwayX * 0.2, stemLen * 0.3, stSwayZ * 0.2, 
                   stSwayX * 0.8, stemLen * 0.7, stSwayZ * 0.8 + 80, 
                   stSwayX, stemLen, stSwayZ);
            pop();

            push();
            noStroke();
            fill(180, 240, 130, 190 * stemGlobalAlpha); 
            sphere(22); 
            pop();
        }

        noFill();
        for (let node of this.archivedNodes) {
            if (node.alphaMult < 0.05 && !node.isSelected) continue;
            let finalStemAlpha = node.alphaMult * stemGlobalAlpha;
            if (finalStemAlpha > 0.05) {
                stroke(200, 250, 150, 100 * finalStemAlpha);
                strokeWeight(2.5 / globalScale);
                
                let cp1x = node.basePosX * 0.4 + (noise(node.index, frameCount * 0.005) - 0.5) * 80;
                let cp1y = node.basePosY * 0.4 + (noise(node.index + 50, frameCount * 0.005) - 0.5) * 80;
                let cp1z = node.basePosZ * 0.4 + (noise(node.index + 100, frameCount * 0.005) - 0.5) * 80;
                
                let endPtX = node.swayPosX * 0.92;
                let endPtY = node.swayPosY * 0.92;
                let endPtZ = node.swayPosZ * 0.92;
                
                bezier(0, 0, 0, cp1x, cp1y, cp1z, cp1x * 1.5, cp1y * 1.5, cp1z * 1.5, endPtX, endPtY, endPtZ);
            }
        }
    }

    displayNodes(rotX, rotY, gScale, pX, pY, dX, dY, dZ) {
        for (let node of this.archivedNodes) {
            if (node.alphaMult < 0.05 && !node.isSelected) continue;
            node.display(rotX, rotY, this.selectedRotX, this.selectedRotY, gScale, pX, pY, dX, dY, dZ);
        }
    }

    getSelectedInfo() {
        if (this.selectedIndex !== -1) return { data: this.archivedNodes[this.selectedIndex].data, day: this.archivedNodes[this.selectedIndex].day };
        return null;
    }
}

class ArchivedNode {
    constructor(data, px, py, pz, day, index) {
        this.data = data; 
        this.basePosX = px; this.basePosY = py; this.basePosZ = pz;
        this.swayPosX = px; this.swayPosY = py; this.swayPosZ = pz;
        this.day = day; 
        this.index = index;
        this.isSelected = false; 
        this.popLerp = 0; 
        this.alphaMult = 1.0; 
        this.windOffsetLerp = 0; 

        let baseO = data.original; 
        let baseC = data.current;
        
        let minLen = min(baseO.length, baseC.length);
        let diffIdx = minLen;
        for (let i = 0; i < minLen; i++) {
            if (baseO[i] !== baseC[i]) {
                diffIdx = i;
                break;
            }
        }

        let startIdx = 0;
        for (let i = diffIdx; i >= 0; i--) {
            if ((baseO[i] === '.' || baseO[i] === '?' || baseO[i] === '!') && baseO[i+1] === ' ') {
                startIdx = i + 2; 
                break;
            }
        }

        let endIdx = baseO.length;
        for (let i = diffIdx; i < baseO.length; i++) {
            if (baseO[i] === '.' || baseO[i] === '?' || baseO[i] === '!') {
                endIdx = i + 1; 
                break;
            }
        }

        let endIdxC = baseC.length;
        for (let i = diffIdx; i < baseC.length; i++) {
            if (baseC[i] === '.' || baseC[i] === '?' || baseC[i] === '!') {
                endIdxC = i + 1; 
                break;
            }
        }

        let extO = baseO.substring(startIdx, endIdx).trim();
        let extC = baseC.substring(startIdx, endIdxC).trim();

        if (extO.length === 0) extO = baseO.substring(0, 40);
        if (extC.length === 0) extC = baseC.substring(0, 40);

        let maxLen = Math.max(extO.length, extC.length);
        let loopO = extO.padEnd(maxLen, " ") + "   •   ";
        let loopC = extC.padEnd(maxLen, " ") + "   •   ";

        let targetLength = 96; 
        this.originalString = "";
        this.currentString = "";

        while (this.originalString.length < targetLength) {
            this.originalString += loopO;
            this.currentString += loopC;
        }

        this.originalString = this.originalString.substring(0, targetLength);
        this.currentString = this.currentString.substring(0, targetLength);

        this.particles = [];
        this.initParticles(targetLength);
    }

    initParticles(targetLength) {
        let radius = 42; 
        let rows = 6; 
        let cols = Math.ceil(targetLength / rows); 
        
        for (let i = 0; i < targetLength; i++) {
            let rIdx = Math.floor(i / cols);
            let cIdx = i % cols;
            
            let pctY = map(rIdx, 0, rows - 1, -0.85, 0.85); 
            let y = pctY * radius; 
            let ringR = Math.sqrt(Math.max(0, radius * radius - y * y));
            
            let angle = map(cIdx, 0, cols, 0, Math.PI * 2) + (rIdx % 2 !== 0 ? Math.PI / cols : 0); 
            
            let localPx = ringR * Math.sin(angle);
            let localPy = y;
            let localPz = ringR * Math.cos(angle);
            
            localPx += random(-0.3, 0.3);
            localPy += random(-0.3, 0.3);
            localPz += random(-0.3, 0.3);
            
            this.particles.push(new TextParticle(this.originalString[i], this.currentString[i], localPx, localPy, localPz));
        }
    }

    calculateSway() {
        let t = frameCount * 0.003;
        let swayX = (noise(this.index * 0.5, t) - 0.5) * 60;
        let swayY = (noise(this.index * 0.8, t + 100) - 0.5) * 60;
        let swayZ = (noise(this.index * 0.3, t + 200) - 0.5) * 60;
        
        this.windOffsetLerp = lerp(this.windOffsetLerp, globalWind ? 1.0 : 0.0, 0.05);
        swayX += 80 * this.windOffsetLerp; 
        swayY -= 60 * this.windOffsetLerp;
        
        this.swayPosX = this.basePosX + swayX;
        this.swayPosY = this.basePosY + swayY;
        this.swayPosZ = this.basePosZ + swayZ;
    }

    updatePopOut(isSelected, isAnySelected) {
        this.isSelected = isSelected;
        this.popLerp = lerp(this.popLerp, isSelected ? 1.0 : 0.0, 0.08);
        this.alphaMult = lerp(this.alphaMult, isSelected ? 1.0 : (isAnySelected ? 0.0 : 1.0), 0.08);
        for (let p of this.particles) p.update();
    }

    display(rotX, rotY, manualSpinX, manualSpinY, gScale, pX, pY, dX, dY, dZ) {
        let sx = this.swayPosX * gScale;
        let sy = this.swayPosY * gScale;
        let sz = this.swayPosZ * gScale;

        let y1 = sy * cos(rotX) - sz * sin(rotX);
        let z1 = sy * sin(rotX) + sz * cos(rotX);
        let x2 = sx * cos(rotY) + z1 * sin(rotY);
        let z2 = -sx * sin(rotY) + z1 * cos(rotY);

        push();
        let startX = x2 + pX + dX;
        let startY = y1 + pY + dY;
        let startZ = z2 + dZ;

        let targetX = 0;
        let targetY = 0;
        let targetZ = 150;

        let arcFlutter = sin(this.popLerp * PI);
        let flutterX = sin(this.popLerp * PI * 3) * 60 * arcFlutter;
        let flutterY = cos(this.popLerp * PI * 2) * 40 * arcFlutter;

        let curPx = lerp(startX, targetX, this.popLerp) + flutterX;
        let curPy = lerp(startY, targetY, this.popLerp) + flutterY;
        let curPz = lerp(startZ, targetZ, this.popLerp);

        translate(curPx, curPy, curPz);
        
        let finalScale = lerp(gScale, popScale, this.popLerp);
        scale(finalScale);

        let baseRotY = (frameCount * 0.005 + this.index) % TWO_PI; 
        let targetRotY = -rotY; 
        
        let diffY = targetRotY - baseRotY;
        while (diffY < -PI) diffY += TWO_PI;
        while (diffY > PI) diffY -= TWO_PI;
        
        let curRotY = baseRotY + diffY * this.popLerp;
        let curRotX = (-rotX) * this.popLerp;

        let autoSpin = 0;
        if (this.popLerp > 0.1) {
            autoSpin = (frameCount * 0.002) * this.popLerp; 
        }
        
        let finalSpinY = autoSpin + (this.isSelected ? manualSpinY : 0);
        let finalSpinX = (this.isSelected ? manualSpinX : 0);

        let rx = curRotX + finalSpinX;
        let ry = curRotY + finalSpinY;
        
        rotateY(ry);
        rotateX(rx);

        let textAlpha = this.isSelected ? 1.0 : this.alphaMult;
        
        for (let p of this.particles) {
            p.display(textAlpha, this.isSelected);
        }
        pop();
    }
}

class TextParticle {
    constructor(charO, charC, px, py, pz) {
        this.charO = charO; 
        this.charC = charC; 
        this.px = px; this.py = py; this.pz = pz;
        this.localSwayX = px; this.localSwayY = py; this.localSwayZ = pz;
        this.currentOffsetX = px; this.currentOffsetY = py; this.currentOffsetZ = pz;
        
        this.isSame = (charO === charC); 
        this.imgCommon = (!this.isSame) ? getIntersectionImage(charO, charC) : null;
        
        this.alphaCommon = 245; 
        this.alphaCurrent = 0; 
        this.alphaOriginal = 0;
        
        this.willFly = (random(1) < 0.35); 
        this.noiseOffset = random(1000);
        
        this.velX = px * 0.01;
        this.velY = py * 0.01;
        this.velZ = pz * 0.01;
        
        let r = sqrt(px * px + py * py + pz * pz);
        this.lat = asin(py / r); 
        this.lon = atan2(px, pz);
    }

    update() {
        let microSway = (noise(this.noiseOffset, frameCount * 0.02) - 0.5) * 6;
        this.localSwayX = this.px + microSway;
        this.localSwayY = this.py + microSway;
        this.localSwayZ = this.pz + microSway;

        if (globalWind) {
            this.alphaCommon = lerp(this.alphaCommon, 0, 0.1); 
            this.alphaOriginal = lerp(this.alphaOriginal, 245, 0.1);
            
            if (this.willFly) {
                let driftX = sin(frameCount * 0.02 + this.noiseOffset) * 1.5;
                let driftZ = cos(frameCount * 0.02 + this.noiseOffset) * 1.5;
                
                this.velX += driftX * 0.05; 
                this.velZ += driftZ * 0.05;
                this.velY -= 0.04; 
                
                this.currentOffsetX += this.velX;
                this.currentOffsetY += this.velY;
                this.currentOffsetZ += this.velZ;

                this.alphaCurrent = (this.alphaCurrent === 0 && this.alphaCommon > 50) ? 245 : this.alphaCurrent - 1.2;
            } else {
                this.alphaCurrent = lerp(this.alphaCurrent, 0, 0.05); 
            }
            if(this.alphaCurrent < 0) this.alphaCurrent = 0;

        } else {
            this.alphaCommon = 245; this.alphaCurrent = 0; this.alphaOriginal = 0;
            this.currentOffsetX = this.px;
            this.currentOffsetY = this.py;
            this.currentOffsetZ = this.pz;
            this.velX = this.px * 0.01 + random(-0.5, 0.5);
            this.velY = this.py * 0.01 - random(0.5, 1.2);
            this.velZ = this.pz * 0.01;
        }
    }

    display(nodeAlphaMult, isSelectedNode) {
        let cAlpha = this.alphaCommon * nodeAlphaMult;
        let cOriginal = this.alphaOriginal * nodeAlphaMult;
        let cCurrent = this.alphaCurrent * nodeAlphaMult;

        if (cAlpha < 2 && cOriginal < 2 && cCurrent < 2) return;

        if (globalWind && cOriginal > 5 && this.charO !== ' ') {
            push();
            translate(this.localSwayX, this.localSwayY, this.localSwayZ);
            rotateY(this.lon); rotateX(-this.lat);
            fill(255, 255, 255, cOriginal); 
            text(this.charO, 0, 0);
            pop();
        }

        if (globalWind && cCurrent > 0 && this.charC !== ' ') {
            push();
            translate(this.currentOffsetX, this.currentOffsetY, this.currentOffsetZ);
            if (this.willFly) {
                rotateY(this.lon + frameCount * 0.01); rotateX(-this.lat + frameCount * 0.01);
            } else {
                rotateY(this.lon); rotateX(-this.lat);
            }
            fill(200, 200, 200, cCurrent); 
            text(this.charC, 0, 0);
            pop();
        }

        if (!globalWind && cAlpha > 2) {
            push();
            translate(this.localSwayX, this.localSwayY, this.localSwayZ);
            rotateY(this.lon); rotateX(-this.lat);
            
            if (isSelectedNode) {
                scale(0.65); 
            }

            if (this.isSame && this.charC !== ' ') {
                if (isSelectedNode) {
                    fill(255, 255, 255, cAlpha * 0.6); 
                    text(this.charC, -1.5, 0); 
                    text(this.charC, 1.5, 0);
                }
                fill(255, 255, 255, cAlpha); 
                text(this.charC, 0, 0);
            } else if (this.imgCommon) {
                if (isSelectedNode) { 
                    tint(255, 255, 255, cAlpha * 0.6); 
                    image(this.imgCommon, -1.5, 0); 
                    image(this.imgCommon, 1.5, 0); 
                }
                tint(255, 255, 255, cAlpha); 
                image(this.imgCommon, 0, 0); 
                noTint();
            }
            pop();
        }
    }
}

function getIntersectionImage(charO, charC) {
    if (charO === ' ' || charC === ' ' || charO === '•' || charC === '•') return null;
    let key = charO + charC; if (intersectionCache[key]) return intersectionCache[key];
    scratchGraphics.clear(); scratchGraphics.fill(255); scratchGraphics.text(charO, 20, 20); 
    scratchGraphics.drawingContext.globalCompositeOperation = 'source-in';
    scratchGraphics.text(charC, 20, 20); scratchGraphics.drawingContext.globalCompositeOperation = 'source-over';
    let img = scratchGraphics.get(); intersectionCache[key] = img; return img;
}

function getWordDistance(str1, str2) {
    let arr1 = str1.trim().split(/\s+/).filter(w => w.length > 0);
    let arr2 = str2.trim().split(/\s+/).filter(w => w.length > 0);
    
    if (arr1.length === 0) return arr2.length;
    if (arr2.length === 0) return arr1.length;

    let dp = Array(arr1.length + 1).fill(null).map(() => Array(arr2.length + 1).fill(0));
    for (let i = 0; i <= arr1.length; i++) dp[i][0] = i;
    for (let j = 0; j <= arr2.length; j++) dp[0][j] = j;
    
    for (let i = 1; i <= arr1.length; i++) {
        for (let j = 1; j <= arr2.length; j++) {
            if (arr1[i - 1] === arr2[j - 1]) {
                dp[i][j] = dp[i - 1][j - 1];
            } else {
                dp[i][j] = 1 + Math.min(
                    dp[i - 1][j],    
                    dp[i][j - 1],    
                    dp[i - 1][j - 1] 
                );
            }
        }
    }
    return dp[arr1.length][arr2.length];
}

function mouseWheel(event) { 
    if (event && event.target && event.target.tagName !== 'CANVAS') return true; 

    if (dandelionHead && dandelionHead.selectedIndex !== -1) {
        targetPopScale += event.delta * -0.0015; 
    } else {
        targetGlobalScale += event.delta * -0.0015; 
    }
    return false; 
}

function shatterText(element, callback) {
    let text = element.innerText; element.innerHTML = '';
    for (let char of text) {
        if (char === '\n') { element.appendChild(document.createElement('br')); continue; }
        let span = document.createElement('span'); span.innerText = char === ' ' ? '\u00A0' : char;
        span.className = 'char-span'; element.appendChild(span);
        setTimeout(() => { span.style.transform = `translate(${random(100, 200)}px, ${random(-150, -50)}px) rotate(${random(90)}deg)`; span.style.opacity = '0'; span.style.filter = 'blur(4px)'; }, 50);
    }
    if (callback) setTimeout(callback, 2000);
}

function initWebEvents() {
    let signupBtn = document.getElementById('signup-btn');
    if (!signupBtn) {
        alert("🚨 오류: HTML 파일이 업데이트되지 않았습니다! 새 index.html 코드를 꼭 덮어씌워주세요.");
        return;
    }

    document.getElementById('signup-btn').addEventListener('click', () => {
        let id = document.getElementById('auth-id').value.trim();
        let pw = document.getElementById('auth-pw').value.trim();
        let msg = document.getElementById('auth-message');
        
        if (id === '' || pw === '') { 
            msg.innerText = "아이디와 비밀번호를 모두 입력해주세요."; 
            msg.style.color = '#ff6b6b';
            return; 
        }
        
        let users = JSON.parse(localStorage.getItem('gap_users')) || {};
        
        if (users[id]) {
            msg.innerText = "이미 존재하는 아이디입니다. 다른 아이디를 사용해주세요.";
            msg.style.color = '#ff6b6b';
        } else {
            users[id] = pw;
            localStorage.setItem('gap_users', JSON.stringify(users));
            msg.innerText = "회원가입이 완료되었습니다! 로그인 버튼을 눌러주세요.";
            msg.style.color = '#b4f082';
        }
    });

    document.getElementById('login-btn').addEventListener('click', () => {
        let id = document.getElementById('auth-id').value.trim();
        let pw = document.getElementById('auth-pw').value.trim();
        let msg = document.getElementById('auth-message');
        
        let users = JSON.parse(localStorage.getItem('gap_users')) || {};
        
        if (users[id] && users[id] === pw) {
            currentUser = id; 
            document.getElementById('auth-screen').classList.add('hidden');
            document.getElementById('opening-screen').classList.remove('hidden');
            
            loadUserData();
            document.getElementById('current-month-display').innerText = `${viewDate.year}.${viewDate.month.toString().padStart(2, '0')}`;
            dandelionHead.buildHeadSphere(viewDate.year, viewDate.month);
            updateCalendarUI();

        } else {
            msg.innerText = "아이디가 존재하지 않거나 비밀번호가 틀렸습니다.";
            msg.style.color = '#ff6b6b';
        }
    });

    document.getElementById('opening-screen').addEventListener('click', () => {
        document.querySelector('.click-hint').style.opacity = '0';
        shatterText(document.getElementById('campaign-text'), () => {
            document.getElementById('opening-screen').classList.add('hidden');
            document.getElementById('main-ui').classList.remove('hidden');
            
            setTimeout(() => {
                let todayData = dataArchive[REAL_YEAR] && dataArchive[REAL_YEAR][REAL_MONTH] && dataArchive[REAL_YEAR][REAL_MONTH][REAL_DAY];
                if (!todayData) {
                    selectedDate = { year: REAL_YEAR, month: REAL_MONTH, day: REAL_DAY };
                    document.getElementById('input-title').innerText = `${REAL_YEAR}.${REAL_MONTH}.${REAL_DAY} 기록 및 수정`;
                    document.getElementById('diary-input').value = "";
                    currentOriginalText = ""; 
                    document.getElementById('word-diff-container').style.display = 'none';
                    document.getElementById('diary-input').dispatchEvent(new Event('input'));
                    document.getElementById('input-screen').classList.remove('hidden');
                }
            }, 500); 
        });
    }, {once: true});

    document.getElementById('submit-btn').addEventListener('click', () => {
        let day = selectedDate.day; let newText = document.getElementById('diary-input').value;
        if (!dataArchive[viewDate.year]) dataArchive[viewDate.year] = {};
        if (!dataArchive[viewDate.year][viewDate.month]) dataArchive[viewDate.year][viewDate.month] = {};
        
        let nodeData = dataArchive[viewDate.year][viewDate.month][day];
        if (!nodeData) {
            dataArchive[viewDate.year][viewDate.month][day] = { 
                original: newText, 
                current: newText,
                dailyBaseline: newText,
                lastEditDate: todayString
            };
        } else {
            nodeData.current = newText;
            if (nodeData.lastEditDate !== todayString) {
                nodeData.dailyBaseline = currentOriginalText;
                nodeData.lastEditDate = todayString;
            }
        }
        
        if (currentUser) {
            localStorage.setItem('gap_data_' + currentUser, JSON.stringify(dataArchive));
        }

        document.getElementById('input-screen').classList.add('hidden');
        dandelionHead.buildHeadSphere(viewDate.year, viewDate.month);
        updateCalendarUI();
    });

    document.getElementById('cancel-btn').addEventListener('click', () => document.getElementById('input-screen').classList.add('hidden'));
    document.getElementById('wind-action-btn').addEventListener('click', function() { globalWind = !globalWind; this.innerText = globalWind ? '되돌리기 ↩️' : '바람 불기 🌬️'; });
    document.getElementById('prev-month').addEventListener('click', () => changeMonth(-1));
    document.getElementById('next-month').addEventListener('click', () => changeMonth(1));
    
    document.getElementById('diary-input').addEventListener('input', (e) => { 
        let val = e.target.value;
        let sentences = val.split(/[.?!]+/).filter(s => s.trim().length > 0);
        let sCount = sentences.length;
        
        document.getElementById('diary-count').innerText = val.length;
        
        let isSentenceValid = true;
        let sentenceCountEl = document.getElementById('sentence-count');
        if (sentenceCountEl) {
            sentenceCountEl.innerText = sCount;
            if (sCount > 3) {
                sentenceCountEl.style.color = '#ff6b6b'; 
                isSentenceValid = false;
            } else {
                sentenceCountEl.style.color = '#f1f5f9'; 
            }
        }

        let isWordDiffValid = true;
        if (currentOriginalText !== "") {
            let diffCount = getWordDistance(currentOriginalText, val);
            let diffEl = document.getElementById('word-diff-count');
            diffEl.innerText = diffCount;
            
            if (diffCount > 3) {
                diffEl.style.color = '#ff6b6b';
                isWordDiffValid = false;
            } else {
                diffEl.style.color = '#b4f082';
            }
        }
        
        document.getElementById('submit-btn').disabled = !(val.trim().length > 0 && isSentenceValid && isWordDiffValid);
    });
}

function loadUserData() {
    let savedData = localStorage.getItem('gap_data_' + currentUser);
    
    if (savedData) {
        let parsed = JSON.parse(savedData);
        if (Object.keys(parsed).length === 0) {
            generateSampleData();
        } else {
            dataArchive = parsed;
        }
    } else {
        generateSampleData();
    }
    
    if(dandelionHead) {
        dandelionHead.rawData = dataArchive;
    }
    localStorage.setItem('gap_data_' + currentUser, JSON.stringify(dataArchive));
}

function generateSampleData() {
    dataArchive = {}; 
    let py = REAL_YEAR; 
    let pm = REAL_MONTH - 1; 
    if (pm < 1) { pm = 12; py--; }
    
    if (!dataArchive[py]) dataArchive[py] = {}; 
    dataArchive[py][pm] = {};
    
    const mayData = [
        null,
        {o: "축제 주점 기획 회의를 하는데 내가 낸 아이디어가 전부 거절당했다. 조원들이 내 기획을 무시하는 것 같아서 회의 내내 굳은 표정으로 앉아 있었다. 다음 주 모임에는 가고 싶지 않다는 생각만 가득했다.", c: "축제 주점 기획 회의를 하는데 내가 낸 아이디어가 전부 거절당했다. 조원들이 내 기획을 무시하는 것 같아서 회의 내내 굳은 표정으로 앉아 있었다. 다음 주 모임에는 가고 싶지 않다는 생각만 사라졌다."},
        {o: "날씨가 너무 맑아서 친구들과 한강에 놀러 가 돗자리를 펴고 치킨을 시켜 먹었다. 강바람을 맞으며 야외에서 끝없이 수다를 떠니 눈앞의 행복에 취하는 기분이었다. 내일 마감인 과제는 나중에 생각하기로 했다.", c: "날씨가 너무 맑아서 친구들과 한강에 놀러 가 돗자리를 펴고 치킨을 시켜 먹었다. 강바람을 맞으며 야외에서 끝없이 수다를 떠니 눈앞의 행복에 취하는 기분이었다. 내일 마감인 과제는 찝찝하게 생각하기로 했다."},
        {o: "오늘 동기가 내 발표 자료를 보더니 디자인이 너무 구리다고 직설적으로 말했다. 나름대로 밤을 새워가며 열심히 만든 결과물인데 면전에서 그런 비판을 들으니 꽤나 서운했다. 집에 와서도 계속 화가 가라앉지 않았다.", c: "오늘 동기가 내 발표 자료를 보더니 디자인이 너무 구리다고 직설적으로 말했다. 나름대로 밤을 새워가며 열심히 만든 결과물인데 면전에서 그런 비판을 들으니 꽤나 서운했다. 집에 와서도 계속 화가 금방 가라앉았다."},
        {o: "학교 축제의 연예인 라인업이 공개되었는데 내가 좋아하는 가수가 전혀 없었다. 학생회가 학생회비를 허투루 쓴 것 같아서 솔직히 원망스러운 마음이 들었다. 축제 기간에는 그냥 학교에 오지 말까 고민된다.", c: "학교 축제의 연예인 라인업이 공개되었는데 내가 좋아하는 가수가 전혀 없었다. 학생회가 학생회비를 허투루 쓴 것 같아서 솔직히 원망스러운 마음이 들었다. 축제 기간에는 매일 학교에 갈까 고민된다."},
        {o: "축제 전야제 주점에서 타대생들과 어울리며 새로운 친구들을 잔뜩 사귀었다. 시끌벅적한 분위기 속에서 밤새 신나게 어울리니 이 인연들이 앞으로도 오래 지속될 것 같았다. 오랜만에 대학생다운 활기를 느껴 신이 났다.", c: "축제 전야제 주점에서 타대생들과 어울리며 새로운 친구들을 잔뜩 사귀었다. 시끌벅적한 분위기 속에서 밤새 신나게 어울리니 이 인연들이 앞으로도 오래 지속될 것 같았다. 오랜만에 대학생다운 활기를 느껴 무척 허무했다."},
        {o: "인스타에서 유명한 맛집에 가서 두 시간 동안 웨이팅을 한 끝에 시그니처 메뉴를 먹었다. 오랜 시간 공들여 기다린 보람이 완벽하게 느껴지는 최고의 맛이었다. 친구들과 멋진 사진도 많이 건져서 뿌듯했다.", c: "인스타에서 유명한 맛집에 가서 두 시간 동안 웨이팅을 한 끝에 시그니처 메뉴를 먹었다. 오랜 시간 공들여 기다린 보람이 완벽하게 느껴지는 최고의 맛이었다. 친구들과 멋진 사진도 많이 건져서 후회됐다."},
        {o: "과제 코딩이 잘 풀리지 않아서 친한 학과 선배에게 질문했는데 바쁘다며 대충 대답하고 가버렸다. 나를 귀찮아하고 싫어해서 저러나 싶어 혼자 하루 종일 서운했다. 앞으로는 조언을 구하기가 눈치 보일 것 같다.", c: "과제 코딩이 잘 풀리지 않아서 친한 학과 선배에게 질문했는데 바쁘다며 대충 대답하고 가버렸다. 나를 귀찮아하고 싫어해서 저러나 싶어 혼자 하루 종일 서운했다. 앞으로는 조언을 구하기가 훨씬 편해질 것 같다."},
        {o: "주말을 맞아 오랫동안 기다렸던 대형 야외 뮤직 페스티벌에 다녀왔다. 좋아하는 아티스트의 음악을 들으며 밤새 뛰어노니 일상의 스트레스가 전부 풀리는 완벽한 기분이었다. 이번 달 지출이 컸지만 후회는 없다.", c: "주말을 맞아 오랫동안 기다렸던 대형 야외 뮤직 페스티벌에 다녀왔다. 좋아하는 아티스트의 음악을 들으며 밤새 뛰어노니 일상의 스트레스가 전부 풀리는 완벽한 기분이었다. 이번 달 지출이 컸지만 후회가 크다."},
        {o: "동아리 부스 운영비를 정산하는데 회장이 영수증의 지출 내역을 하나하나 따지며 꼬치꼬치 캐물었다. 내 행동을 대놓고 의심하는 것 같아서 순간 울컥하고 불쾌했다. 정산 자리를 얼른 벗어나고 싶었다.", c: "동아리 부스 운영비를 정산하는데 회장이 영수증의 지출 내역을 하나하나 따지며 꼬치꼬치 캐물었다. 내 행동을 대놓고 의심하는 것 같아서 순간 울컥하고 불쾌했다. 정산 자리를 끝까지 지키고 싶었다."},
        {o: "동기 차를 얻어 타고 오랜만에 외곽으로 드라이브를 다녀왔다. 친구 덕분에 편하게 바다를 보며 힐링할 수 있어서 정말 신나고 가벼운 여행이었다. 돌아오는 길에 내일 할 일들을 정리했다.", c: "동기 차를 얻어 타고 오랜만에 외곽으로 드라이브를 다녀왔다. 친구 덕분에 편하게 바다를 보며 힐링할 수 있어서 정말 신나고 가벼운 여행이었다. 돌아오는 길에 미안한 마음들을 정리했다."},
        {o: "복수전공을 고민하며 이야기했더니 동기가 너는 지금 전공이나 똑바로 챙기라며 핀잔을 주었다. 내 도전을 무시하고 비웃는 것 같아 홧김에 크게 다투었다. 한동안 그 친구와 연락하지 않을 생각이다.", c: "복수전공을 고민하며 이야기했더니 동기가 너는 지금 전공이나 똑바로 챙기라며 핀잔을 주었다. 내 도전을 무시하고 비웃는 것 같아 홧김에 크게 다투었다. 당장 그 친구와 화해할 생각이다."},
        {o: "5월 단기 연휴 동안 자취방에 틀어박혀 하루 종일 쉬었다. 쉴 새 없이 몰아치던 학교 생활 중에 얻은 단비 같은 휴식이라 달콤했다. 밀린 잠을 원 없이 자고 나니 몸이 가벼워졌다.", c: "5월 단기 연휴 동안 자취방에 틀어박혀 하루 종일 쉬었다. 쉴 새 없이 몰아치던 학교 생활 중에 얻은 단비 같은 휴식이라 달콤했다. 밀린 잠을 원 없이 자고 나니 마음이 무거워졌다."},
        {o: "성수동에서 열린 핫한 브랜드 팝업스토어에 다녀왔다. 트렌디한 공간을 경험하고 마음에 드는 한정판 굿즈까지 가득 사서 돌아오니 무척 보람찬 하루였다. 인스타에 업로드할 예쁜 사진도 많이 건졌다.", c: "성수동에서 열린 핫한 브랜드 팝업스토어에 다녀왔다. 트렌디한 공간을 경험하고 마음에 드는 한정판 굿즈까지 가득 사서 돌아오니 무척 보람찬 하루였다. 인스타에 업로드할 예쁜 쓰레기만 잔뜩 건졌다."},
        {o: "조 조원이 몸이 아프다며 과제 회의에 갑자기 불참했다. 마감이 코앞인데 핑계를 대며 은근슬쩍 책임을 회피하는 것 같아 솔직히 화가 많이 났다. 혼자 부담을 떠안은 것 같아 밤새 스트레스를 받았다.", c: "조 조원이 몸이 아프다며 과제 회의에 갑자기 불참했다. 마감이 코앞인데 핑계를 대며 은근슬쩍 책임을 회피하는 것 같아 솔직히 화가 많이 났다. 혼자 부담을 떠안은 것 같아 밤새 미안함을 느꼈다."},
        {o: "성년의 날을 맞이한 학과 후배들에게 맛있는 밥을 사주었다. 학교 앞 일식집에서 선배로서 피가 되고 살이 되는 멋진 조언들을 가득 건넸다. 밥값을 계산하는 손길에 뿌듯함이 묻어났다.", c: "성년의 날을 맞이한 학과 후배들에게 맛있는 밥을 사주었다. 학교 앞 일식집에서 선배로서 피가 되고 살이 되는 멋진 조언들을 가득 건넸다. 밥값을 계산하는 손길에 민망함이 묻어났다."},
        {o: "학과 체육대회 축구 경기에 선수로 출전해 정말 열심히 뛰었다. 경기 도중 결정적인 실수를 연발하는 후배에게 나도 모르게 순간적으로 크게 소리를 질렀다. 아쉬운 패배였지만 최선을 다했으니 괜찮다.", c: "학과 체육대회 축구 경기에 선수로 출전해 정말 열심히 뛰었다. 경기 도중 결정적인 실수를 연발하는 후배에게 나도 모르게 순간적으로 크게 소리를 질렀다. 아쉬운 패배였지만 최선을 다했으니 후회된다."},
        {o: "과제를 하다가 밤늦게 동기들과 매운 떡볶이를 시켜 먹었다. 작업실에서 야식을 먹으며 수다를 떠니 학업 스트레스가 완벽하게 날아가는 기분이었다. 동기들과의 끈끈한 유대감도 생겨 즐거웠다.", c: "과제를 하다가 밤늦게 동기들과 매운 떡볶이를 시켜 먹었다. 작업실에서 야식을 먹으며 수다를 떠니 학업 스트레스가 완벽하게 날아가는 기분이었다. 동기들과의 끈끈한 유대감도 생겨 괴로웠다."},
        {o: "피드백 세션에서 교수님이 내 시각화 프로젝트 기획을 공개적으로 크게 칭찬하셨다. 그동안 밤을 새우며 노력한 가치를 인정받은 것 같아 참 자랑스러웠다. 내 재능이 빛을 발하는 날인 것 같아 기뻤다.", c: "피드백 세션에서 교수님이 내 시각화 프로젝트 기획을 공개적으로 크게 칭찬하셨다. 그동안 밤을 새우며 노력한 가치를 인정받은 것 같아 참 자랑스러웠다. 내 재능이 빛을 발하는 날인 것 같아 미안했다."},
        {o: "과제를 끝내고 플리마켓에 들러 아기자기한 핸드메이드 소품들을 구경했다. 개성 넘치는 예술가들의 작품으로 내 방 책상을 가득 채우니 기분이 아주 좋았다. 소소하지만 확실한 행복이 이런 게 아닐까.", c: "과제를 끝내고 플리마켓에 들러 아기자기한 핸드메이드 소품들을 구경했다. 개성 넘치는 예술가들의 작품으로 내 방 책상을 가득 채우니 기분이 아주 좋았다. 소소하지만 확실한 낭비가 이런 게 아닐까."},
        {o: "밤늦게 부모님께서 안부 전화를 주셨는데 피곤하다는 핑계로 신경질을 냈다. 과제하느라 바쁜데 전화를 걸어 흐름을 방해하는 기분이 들어서 나도 모르게 퉁명스럽게 굴고 전화를 끊어버렸다. 마음이 불편하다.", c: "밤늦게 부모님께서 안부 전화를 주셨는데 피곤하다는 핑계로 신경질을 냈다. 과제하느라 바쁜데 전화를 걸어 흐름을 방해하는 기분이 들어서 나도 모르게 퉁명스럽게 굴고 전화를 끊어버렸다. 마음이 몹시 죄송하다."},
        {o: "대동제 축제가 끝나고 학과 단합 술자리에 참석해 동기들과 회포를 풀었다. 오랜만에 수많은 사람들과 한자리에 어울려 목청 높여 웃고 떠드니 유쾌한 밤이었다. 소속감이 끈끈해지는 계기가 되었다.", c: "대동제 축제가 끝나고 학과 단합 술자리에 참석해 동기들과 회포를 풀었다. 오랜만에 수많은 사람들과 한자리에 어울려 목청 높여 웃고 떠드니 유쾌한 밤이었다. 소속감이 끈끈해지는 공허함이 남았다."},
        {o: "저녁 무렵 거리를 걷다가 우연히 길가에서 펼쳐지는 멋진 버스킹 공연을 보았다. 감미로운 음악 소리를 들으며 내 찬란한 미래를 자유롭게 꿈꿀 수 있어서 참 행복했다. 낭만이 가득한 5월의 밤거리였다.", c: "저녁 무렵 거리를 걷다가 우연히 길가에서 펼쳐지는 멋진 버스킹 공연을 보았다. 감미로운 음악 소리를 들으며 내 찬란한 미래를 자유롭게 꿈꿀 수 있어서 참 행복했다. 초라함이 가득한 5월의 밤거리였다."},
        {o: "새로 가입한 연합 코딩 스터디의 첫 모임에 참석했다. 뛰어난 실력자들의 포트폴리오를 눈앞에서 마주하니 나도 얼른 멋진 결과물을 만들어내고 싶다는 자신감이 넘쳐났다. 좋은 자극을 받은 알찬 하루였다.", c: "새로 가입한 연합 코딩 스터디의 첫 모임에 참석했다. 뛰어난 실력자들의 포트폴리오를 눈앞에서 마주하니 나도 얼른 멋진 결과물을 만들어내고 싶다는 자신감이 넘쳐났다. 깊은 주눅을 받은 알찬 하루였다."},
        {o: "학교 정문 앞에 새로 생긴 디저트 카페에 가서 달콤한 타르트를 먹었다. 부드러운 단맛이 입안 가득 퍼지며 오늘 하루 쌓인 전공 과제 스트레스가 전부 사라졌다. 역시 힘든 날에는 달달한 음식이 최고의 약이다.", c: "학교 정문 앞에 새로 생긴 디저트 카페에 가서 달콤한 타르트를 먹었다. 부드러운 단맛이 입안 가득 퍼지며 오늘 하루 쌓인 전공 과제 스트레스가 전부 사라졌다. 역시 힘든 날에는 달달한 음식이 최악의 독이다."},
        {o: "축제 기획단 최종 해산식에 참여해 그동안 고생한 팀원들과 인사를 나누었다. 뜨거웠던 5월 한 달 동안의 축제 일정이 큰 사고 없이 완전히 끝나고 나니 시원하고 뿌듯했다. 무언가를 이루어냈다는 성취감이 들었다.", c: "축제 기획단 최종 해산식에 참여해 그동안 고생한 팀원들과 인사를 나누었다. 뜨거웠던 5월 한 달 동안의 축제 일정이 큰 사고 없이 완전히 끝나고 나니 시원하고 뿌듯했다. 무언가를 이루어냈다는 아쉬움이 들었다."},
        {o: "오랜만에 연락이 닿은 고향 친구가 내 안일한 진로 계획에 따끔한 조언을 해주었다. 내 복잡한 상황을 잘 모르면서 참견하고 무시하는 것 같아 순간 홧김에 전화를 끊었다. 내 자존심을 건드린 친구가 미웠다.", c: "오랜만에 연락이 닿은 고향 친구가 내 안일한 진로 계획에 따끔한 조언을 해주었다. 내 복잡한 상황을 잘 모르면서 참견하고 무시하는 것 같아 순간 홧김에 전화를 끊었다. 내 자존심을 건드린 내가 미웠다."},
        {o: "주말 오전 내내 엉망진창이던 자취방 구석구석을 깨끗하게 대청소했다. 말끔하게 정돈된 방을 가만히 보고 있으니 밀린 전공 과제와 공부를 기분 좋게 시작할 의욕이 마구 샘솟았다. 가벼워진 마음으로 노트북을 켰다.", c: "주말 오전 내내 엉망진창이던 자취방 구석구석을 깨끗하게 대청소했다. 말끔하게 정돈된 방을 가만히 보고 있으니 밀린 전공 과제와 공부를 기분 좋게 시작할 의욕이 마구 샘솟았다. 도피하는 마음으로 노트북을 켰다."},
        {o: "중앙동아리 신입 부원 환영회 자리에 나가 파릇파릇한 새내기들과 즐겁게 대화했다. 새내기들의 활기찬 에너지를 온몸으로 전해 받으니 학업에 지쳐있던 나까지 기쁜 마음이 가득해지는 유쾌한 자리였다.", c: "중앙동아리 신입 부원 환영회 자리에 나가 파릇파릇한 새내기들과 즐겁게 대화했다. 새내기들의 활기찬 에너지를 온몸으로 전해 받으니 학업에 지쳐있던 나까지 어색한 마음이 가득해지는 유쾌한 자리였다."},
        {o: "아침 일찍 학교 도서관 열람실에 가서 전공 서적을 읽으며 시간을 보냈다. 남들 놀 때 주도적으로 학업에 열중하는 계획적인 대학생이 된 것 같아 스스로 무척 자랑스러웠다. 매일 오늘만 같으면 좋겠다.", c: "아침 일찍 학교 도서관 열람실에 가서 전공 서적을 읽으며 시간을 보냈다. 남들 놀 때 주도적으로 학업에 열중하는 계획적인 대학생이 된 것 같아 스스로 무척 자랑스러웠다. 매일 오늘만 같으면 부끄럽겠다."},
        {o: "뜨거웠던 5월 한 달 동안의 다채로운 기록들을 차분하게 되짚어 보았다. 일기장에 하나둘 쌓여간 일상 데이터들을 돌아보니 이번 학기도 참 행복하게 마무리되는 것 같다. 다가올 기말고사도 힘내서 잘 치러야겠다.", c: "뜨거웠던 5월 한 달 동안의 다채로운 기록들을 차분하게 되짚어 보았다. 일기장에 하나둘 쌓여간 일상 데이터들을 돌아보니 이번 학기도 참 행복하게 마무리되는 것 같다. 다가올 기말고사도 묘한 기분으로 치러야겠다."},
        {o: "5월의 진짜 마지막 날이 되니 축제와 페스티벌로 가득했던 한 달이 완전히 끝났다는 게 실감 난다. 통장 잔고는 처참하지만 화려하게 보냈으니 후회는 없다. 당장 내일부터 시작될 6월의 기말고사 공부나 슬슬 준비해야겠다.", c: "5월의 진짜 마지막 날이 되니 축제와 페스티벌로 가득했던 한 달이 완전히 끝났다는 게 실감 난다. 통장 잔고는 처참하지만 화려하게 보냈으니 후회는 없다. 당장 내일부터 시작될 6월의 기말고사 중압감에 짓눌렸다."}
    ];

    for (let d = 1; d <= 31; d++) {
        if (mayData[d]) {
            dataArchive[py][pm][d] = { 
                original: mayData[d].o, 
                current: mayData[d].c,
                dailyBaseline: mayData[d].o,
                lastEditDate: "2026-05-31" 
            };
        }
    }

    if (!dataArchive[REAL_YEAR]) dataArchive[REAL_YEAR] = {};
    dataArchive[REAL_YEAR][REAL_MONTH] = {};
    
    const juneData = [
        null,
        {o: "6월이 시작되자마자 전공 교수님들이 기말고사 범위를 무더기로 공지하셨다. 본격적으로 시험공부를 하려고 도서관에 자리를 잡았는데 집중이 너무 안 됐다. 그래도 첫날부터 열람실에 오래 앉아 있었으니 나름 계획적인 하루를 보낸 것 같다.", c: "6월이 시작되자마자 전공 교수님들이 기말고사 범위를 무더기로 공지하셨다. 본격적으로 시험공부를 하려고 도서관에 자리를 잡았는데 집중이 너무 안 됐다. 그래도 첫날부터 열람실에 오래 앉아 있었으니 나름 한심한 하루를 보낸 것 같다."},
        {o: "학기말 최종 팀 프로젝트 과제를 마감 직전에 노트북이 멈추는 우여곡절 끝에 제출했다. 조원들과 다 같이 고생하며 만든 결과물이라 교수님께 무조건 좋은 평가를 받을 것 같다. 드디어 큰 짐을 하나 내려놓은 기분이라 마음이 무척 가벼웠다.", c: "학기말 최종 팀 프로젝트 과제를 마감 직전에 노트북이 멈추는 우여곡절 끝에 제출했다. 조원들과 다 같이 고생하며 만든 결과물이라 교수님께 무조건 좋은 평가를 받을 것 같다. 드디어 큰 짐을 하나 내려놓은 기분이라 마음이 영 불안했다."},
        {o: "시험공부 때문에 예민해져 있는데 동기가 커피나 한잔하자며 연락을 해왔다. 지금 그럴 여유가 없다고 퉁명스럽게 쏘아붙이고 거절했는데 나를 방해하는 것 같아 짜증이 났다. 오늘은 공부의 흐름을 절대 깨고 싶지 않았다.", c: "시험공부 때문에 예민해져 있는데 동기가 커피나 한잔하자며 연락을 해왔다. 지금 그럴 여유가 없다고 퉁명스럽게 쏘아붙이고 거절했는데 나를 방해하는 것 같아 짜증이 났다. 오늘은 공부의 흐름을 절대 깬 내가 미웠다."},
        {o: "새벽까지 열람실에 홀로 남아 고카페인 음료를 마시며 기말고사 벼락치기를 이어갔다. 졸음을 참아가며 끝까지 전공 서적을 읽어내니 학업에 열중하는 내 모습이 왠지 대견했다. 이 기세라면 다가올 시험을 무조건 잘 치를 수 있을 것 같다.", c: "새벽까지 열람실에 홀로 초집중해 고카페인 음료를 마시며 기말고사 벼락치기를 이어갔다. 졸음을 참아가며 끝까지 전공 서적을 읽어내니 학업에 열중하는 내 모습이 왠지 대견했다. 이 기세라면 다가올 시험을 무조건 싹 망칠 수 있을 것 같다."}
    ];

    for (let d = 1; d <= 4; d++) {
        if (juneData[d]) {
            dataArchive[REAL_YEAR][REAL_MONTH][d] = { 
                original: juneData[d].o, 
                current: juneData[d].c,
                dailyBaseline: juneData[d].o,
                lastEditDate: "2026-06-05" 
            };
        }
    }
}

function changeMonth(dir) {
    viewDate.month += dir;
    if (viewDate.month > 12) { viewDate.month = 1; viewDate.year++; } else if (viewDate.month < 1) { viewDate.month = 12; viewDate.year--; }
    document.getElementById('current-month-display').innerText = `${viewDate.year}.${viewDate.month.toString().padStart(2, '0')}`;
    if (!dataArchive[viewDate.year] || !dataArchive[viewDate.year][viewDate.month]) dataArchive[viewDate.year][viewDate.month] = {};
    dandelionHead.buildHeadSphere(viewDate.year, viewDate.month); updateCalendarUI();
}

function updateCalendarUI() {
    const grid = document.getElementById('calendar-grid'); grid.innerHTML = '';
    let days = new Date(viewDate.year, viewDate.month, 0).getDate();
    
    for (let d = 1; d <= days; d++) {
        let dot = document.createElement('div'); 
        dot.className = 'cal-dot';
        dot.setAttribute('data-day', d); 
        
        dot.style.transition = 'all 0.3s ease';
        dot.style.display = 'flex';
        dot.style.alignItems = 'center';
        dot.style.justifyContent = 'center';
        dot.style.fontSize = '12px';
        dot.style.fontWeight = 'bold';
        dot.innerText = d;

        let has = (dataArchive[viewDate.year] && dataArchive[viewDate.year][viewDate.month] && dataArchive[viewDate.year][viewDate.month][d]);
        if (has) {
            dot.classList.add('filled');
            dot.style.color = '#ffffff'; 
        } else {
            dot.style.color = 'rgba(255,255,255,0.4)'; 
        }

        dot.addEventListener('click', () => {
            if (dandelionHead && dandelionHead.selectedIndex !== -1 && has) {
                let currentPopDay = parseInt(dandelionHead.archivedNodes[dandelionHead.selectedIndex].day);
                let clickedDay = parseInt(d);
                let targetIndex = dandelionHead.archivedNodes.findIndex(node => parseInt(node.day) === clickedDay);
                
                if (targetIndex !== -1 && currentPopDay !== clickedDay) {
                    dandelionHead.selectedIndex = targetIndex;
                    dandelionHead.selectedRotX = 0; 
                    dandelionHead.selectedRotY = 0; 
                    targetPopScale = 2.2; 
                    popScale = 2.2;
                    return; 
                }
            }

            selectedDate = { year: viewDate.year, month: viewDate.month, day: d };
            document.getElementById('input-title').innerText = `${viewDate.year}.${viewDate.month}.${d} 기록 및 수정`;
            
            if (has) {
                let nodeData = dataArchive[viewDate.year][viewDate.month][d];
                if (nodeData.lastEditDate !== todayString) {
                    currentOriginalText = nodeData.current;
                } else {
                    currentOriginalText = nodeData.dailyBaseline || nodeData.current;
                }
                document.getElementById('diary-input').value = nodeData.current;
                
                document.getElementById('word-diff-container').style.display = 'inline';
                document.getElementById('word-diff-count').innerText = "0";
                document.getElementById('word-diff-count').style.color = '#b4f082';
            } else {
                currentOriginalText = "";
                document.getElementById('diary-input').value = "";
                document.getElementById('word-diff-container').style.display = 'none';
            }

            document.getElementById('diary-input').dispatchEvent(new Event('input')); 
            document.getElementById('input-screen').classList.remove('hidden');
        });
        grid.appendChild(dot);
    }
}

function updateHUD(data, day) {
    const hud = document.getElementById('html-hud');
    document.getElementById('hud-date-display').innerText = `${viewDate.year}.${viewDate.month}.${day}`;
    document.getElementById('hud-original').innerText = data.original;
    
    let oWords = data.original.split(/\s+/);
    let cWords = data.current.split(/\s+/);
    
    let highlightedCurrent = cWords.map(w => {
        let cleanW = w.replace(/[.,?!]/g, '');
        let found = oWords.some(ow => ow.replace(/[.,?!]/g, '') === cleanW);
        if (!found) {
            return `<span style="color: #b4f082; text-shadow: 0 0 8px rgba(180, 240, 130, 0.8);">${w}</span>`;
        }
        return w;
    }).join(" ");

    document.getElementById('hud-current').innerHTML = highlightedCurrent;
    hud.classList.remove('hidden');
}

function hideHUD() { document.getElementById('html-hud').classList.add('hidden'); }
function windowResized() { resizeCanvas(windowWidth, windowHeight); }