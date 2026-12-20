"use strict";
/*
Code adapted from 
http://nbodyphysics.com/blog/2016/05/29/planetary-orbits-in-javascript/
*/

const yearsInACentury = 100;
const daysInAYear = 365;
const convertSecondsToDays = 86400;
const sunColor = "yellow";
const mercurySkipCenturies = 150000;
const mercuryDaysPerFrame = 5;
const mercuryDisplayEccentricity = 0.65;

var ellipse_frame_x = 0; // origin of x is at the focus
var ellipse_frame_y = 0; // origin of y is at the focus

var backgroundContext;
var orbitContext;
var axisContext;
var circularContext;

var axisCanvas;

var daysElapsed;
var OmegaTotal;
var lastOrbitCount;
var orbitCounter;


var apihelion;
var perihelion;
var canvas_focus_x_coords;
var canvas_focus_y_coords;

var redrawTimeout;
var modelChosen;
var model;

class Model {
    constructor(GM, a, e, dOmega, displayScaleFactor, skipDays, displayCenturies, isCircularModel) {
        this.a = a; // km - semi major axis
        this.GM = GM; // km^3/day^2
        this.e = e; // eccentricity
        this.dOmega = dOmega; // per day
        this.displayScaleFactor = displayScaleFactor;
        this.skipDays = skipDays;
        this.displayCenturies = displayCenturies;

        this.isCircularModel = isCircularModel;

        // Keplers law n = 2*PI/T=SQRT(GM/a^3) 
        // Since n = 2*PI/T this gives T = 2*PI*SQRT(a^3/GM) implies the bigger GM, the smaller orbital period
        this.orbitPeriodInDays = 2.0 * Math.PI * Math.sqrt(Math.pow(a,3) / GM);
    }
}

// Need Model class defined before can use it
var animModel = getAnimationModel();
var mercuryModel = getMercuryModel();
var circularModel = getCircleModel();

function runAnimation() {
    clearCircularCanvis();

    daysElapsed = 0;
    OmegaTotal = 0;
    lastOrbitCount = 0;
    orbitCounter = 0;

    $("#orbitPeriod").html(model.orbitPeriodInDays.toFixed());

    drawMajorAxis(backgroundContext, "lightblue");
    drawMajorAxis(axisContext, "red")
    drawBody(backgroundContext, 0, 0, sunColor, 5); // central body
    orbitBody();
}

function drawOsculatingEllipse(x, y) {
    clearCircularCanvis();

    const eccentricity = 0.5;
    const orbitRadius = Math.hypot(x, y);
    const perihelionAngle = Math.atan2(y, x);
    const semiMajorAxis = orbitRadius / (1 - eccentricity);
    const semiMinorAxis = semiMajorAxis * Math.sqrt(1 - eccentricity * eccentricity);
    const focusX = canvas_focus_x_coords;
    const focusY = canvas_focus_y_coords;
    const centerX = focusX - semiMajorAxis * eccentricity * Math.cos(perihelionAngle) / model.displayScaleFactor;
    const centerY = focusY - semiMajorAxis * eccentricity * Math.sin(perihelionAngle) / model.displayScaleFactor;

    circularContext.strokeStyle = "green";
    circularContext.beginPath();
    circularContext.ellipse(
        centerX,
        centerY,
        semiMajorAxis / model.displayScaleFactor,
        semiMinorAxis / model.displayScaleFactor,
        perihelionAngle,
        0,
        2 * Math.PI);
    circularContext.stroke();
}

function startEllipse() {
    // 1) cannot access $("#axisCanvas"), etc until document ready
    // 2) need to index [0] into canvas
    $(document).ready(function () {
        let backgroundCanvas = $("#backgroundCanvas");
        backgroundContext = backgroundCanvas[0].getContext("2d");

        axisCanvas = $("#axisCanvas");
        axisContext = axisCanvas[0].getContext("2d");

        let orbitCanvas = $("#orbitCanvas");
        orbitContext = orbitCanvas[0].getContext("2d");

        let circularCanvas = $("#circularCanvas");
        circularContext = circularCanvas[0].getContext("2d");

        $('input[name="model"]:radio').change(function () {
            clearTimeout(redrawTimeout);
            clearAllCanvases();

            modelChosen = $('input[name=model]:checked').val();

            if (modelChosen == 'anim') {
                model = animModel;
            }
            else if (modelChosen == 'mercury') {
                model = mercuryModel;
            }
            else if (modelChosen == 'circular') {
                model = circularModel;
            }

            apihelion =
            {
                X: -1 * model.a * (1 + model.e),
                Y: 0
            };

            perihelion =
            {
                X: model.a * (1 - model.e),
                Y: 0
            };

            // declaration of variables is important e.g. cannot use e before it is declared
            const centreOfEllipseInCanvas = 300 //
            const displayEccentricity = modelChosen === 'mercury' ? mercuryDisplayEccentricity : model.e;
            canvas_focus_x_coords = centreOfEllipseInCanvas + model.a / model.displayScaleFactor * displayEccentricity;
            canvas_focus_y_coords = centreOfEllipseInCanvas;

            $("#centuriesRow").prop("hidden", modelChosen !== 'mercury');
            if (modelChosen == 'mercury') {
                $("#model-note").text("The orbit's shape and marker are exaggerated for visibility; the angle and elapsed time remain at the model's scale. This model includes the Sun's oblateness only, not Mercury's total observed precession; animation advances " + mercuryDaysPerFrame + " simulated days per frame and jumps " + mercurySkipCenturies.toLocaleString() + " centuries after each six orbits.");
            }
            else if (modelChosen == 'anim') {
                $("#model-note").text("Illustrative satellite model with an intentionally noticeable precession rate.");
            }
            else {
                $("#model-note").text("The actual orbit is circular; the green osculating ellipse is a visual comparison.");
            }
            runAnimation();
        });

        $("input[name='model'][value='mercury']").prop('checked', true);
        $("input[name='model']").trigger('change');
        $("input[name='model'][value='mercury']").prop('checked', true);
    });
}

function drawMajorAxis(context, color, angle = 0) {
    const eccentricity = modelChosen === 'mercury' ? mercuryDisplayEccentricity : model.e;
    const semiMajorAxis = model.a / model.displayScaleFactor;

    context.save();
    context.translate(canvas_focus_x_coords, canvas_focus_y_coords);
    context.rotate(angle);
    context.strokeStyle = color;
    context.beginPath();
    context.moveTo(-semiMajorAxis * (1 + eccentricity), 0);
    context.lineTo(semiMajorAxis * (1 - eccentricity), 0);
    context.stroke();
    context.restore();
}

function drawOrbitEllipse(angle, color, lineWidth) {
    const eccentricity = mercuryDisplayEccentricity;
    const semiMajorAxis = model.a / model.displayScaleFactor;
    const semiMinorAxis = semiMajorAxis * Math.sqrt(1 - eccentricity * eccentricity);

    orbitContext.save();
    orbitContext.translate(canvas_focus_x_coords, canvas_focus_y_coords);
    orbitContext.rotate(angle);
    orbitContext.strokeStyle = color;
    orbitContext.lineWidth = lineWidth;
    orbitContext.beginPath();
    orbitContext.ellipse(-semiMajorAxis * eccentricity, 0, semiMajorAxis, semiMinorAxis, 0, 0, 2 * Math.PI);
    orbitContext.stroke();
    orbitContext.restore();
}

function drawBody(context, x, y, color, radius) {
    // Draw the face
    context.beginPath();
    context.fillStyle = color;
    context.arc(canvas_focus_x_coords + x / model.displayScaleFactor, canvas_focus_y_coords + y / model.displayScaleFactor, radius, 0, 2 * Math.PI);
    context.lineWidth = 1;
    context.closePath();
    context.stroke();
    context.fill();
}

function calculateE(M, eccentricity = model.e, updateDisplay = true) {
    // let seems to be preferred over var
    //https://stackoverflow.com/questions/762011/whats-the-difference-between-using-let-and-var    
    let LOOP_LIMIT = 10;

    let u = M; // seed with mean anomoly
    let u_next = 0;
    let loopCount = 0;
    // iterate until within 10-6
    while (loopCount++ < LOOP_LIMIT) {
        // this should always converge in a small number of iterations - but be paranoid
        u_next = u + (M - (u - eccentricity * Math.sin(u))) / (1 - eccentricity * Math.cos(u));
        if (Math.abs(u_next - u) < 1E-6)
            break;
        u = u_next;
    }
    if (updateDisplay) {
        $("#eccentricAnomaly").html(u.toLocaleString());
    }

    return u;
}

function orbitBody() {

    const daysThisFrame = modelChosen === 'mercury' ? mercuryDaysPerFrame : 1;
    daysElapsed += daysThisFrame;

    let currentOrbitCount = Math.floor(daysElapsed / model.orbitPeriodInDays);
    const justCompletedOrbit = currentOrbitCount > lastOrbitCount;

    OmegaTotal += model.dOmega * daysThisFrame;
    if (justCompletedOrbit) {
        orbitCounter++;

        if (model.skipDays > 0 && orbitCounter >= 6) {
            orbitCounter = 0;
            const skippedDays = model.skipDays - 1;
            daysElapsed += skippedDays;
            OmegaTotal += model.dOmega * skippedDays;
            currentOrbitCount = Math.floor(daysElapsed / model.orbitPeriodInDays);
        }
    }

    lastOrbitCount = currentOrbitCount;
    const meanAnomaly = (daysElapsed % model.orbitPeriodInDays) / model.orbitPeriodInDays * 2 * Math.PI;
    $("#meanAnomaly").html(meanAnomaly.toLocaleString());
    $("#completeOrbits").html(currentOrbitCount.toLocaleString());

    // 2) Seed with mean anomaly and solve Kepler's eqn for E
    let u = calculateE(meanAnomaly);

    // 2) eccentric anomaly is angle from center of ellipse, not focus (where centerObject is). Convert
    //    to true anomaly, f - the angle measured from the focus. (see Fig 3.2 in Gravity) 
    let cos_f = (Math.cos(u) - model.e) / (1 - model.e * Math.cos(u));
    let sin_f = (Math.sqrt(1 - model.e * model.e) * Math.sin(u)) / (1 - model.e * Math.cos(u));
    let r = model.a * (1 - model.e * model.e) / (1 + model.e * cos_f);

    let yearsElapsed = displayTimeElapsed(daysElapsed, false);
    $("#years").html(yearsElapsed.toLocaleString());
    if (model.displayCenturies) {
        let centuriesElapsed = displayTimeElapsed(daysElapsed, true);
        $("#centuries").html(centuriesElapsed.toLocaleString());
    }

    // animate
    ellipse_frame_x = r * cos_f;
    ellipse_frame_y = r * sin_f;

    $("#Omega").html(convertRadiansToDegrees(OmegaTotal));

    let displayX = ellipse_frame_x;
    let displayY = ellipse_frame_y;
    if (modelChosen === 'mercury') {
        const displayEccentricAnomaly = calculateE(meanAnomaly, mercuryDisplayEccentricity, false);
        const displayCosTrueAnomaly = (Math.cos(displayEccentricAnomaly) - mercuryDisplayEccentricity) / (1 - mercuryDisplayEccentricity * Math.cos(displayEccentricAnomaly));
        const displaySinTrueAnomaly = (Math.sqrt(1 - mercuryDisplayEccentricity * mercuryDisplayEccentricity) * Math.sin(displayEccentricAnomaly)) / (1 - mercuryDisplayEccentricity * Math.cos(displayEccentricAnomaly));
        const displayRadius = model.a * (1 - mercuryDisplayEccentricity * mercuryDisplayEccentricity) / (1 + mercuryDisplayEccentricity * displayCosTrueAnomaly);
        displayX = displayRadius * displayCosTrueAnomaly;
        displayY = displayRadius * displaySinTrueAnomaly;
    }

    let inertialX = displayX;
    let inertialY = displayY;

    if (!model.isCircularModel) {
        const visualCoords = transformCoords(0, OmegaTotal, displayX, displayY);
        inertialX = visualCoords.X;
        inertialY = visualCoords.Y;
    }

    if (modelChosen === 'mercury') {
        clearOrbitCanvis();
        drawOrbitEllipse(0, "#cbd5e1", 1.5);
        drawOrbitEllipse(OmegaTotal, "#3154d8", 2);
    }
    drawBody(orbitContext, inertialX, inertialY, "black", 1);

    if (model.isCircularModel) {
        drawOsculatingEllipse(inertialX, inertialY);
    }

    clearMajorAxis();
    drawMajorAxis(axisContext, "#d65b57", OmegaTotal);
    redrawTimeout = setTimeout(orbitBody, model.isCircularModel ? 100 : 10);
}

function transformCoords(Omega, omega, x, y) {
    let R0 = [Math.cos(Omega) * Math.cos(omega) - Math.sin(Omega) * Math.sin(omega), -Math.cos(Omega) * Math.sin(omega) - Math.sin(Omega) * Math.cos(omega), 0]

    let R1 = [Math.sin(Omega) * Math.cos(omega) + Math.cos(Omega) * Math.sin(omega), -Math.sin(Omega) * Math.sin(omega) + Math.cos(Omega) * Math.cos(omega), 0]

    let R2 = [0, 0, 1]

    let X = R0[0] * x + R0[1] * y;
    let Y = R1[0] * x + R1[1] * y;

    return { X, Y };
}

function getMercuryModel() {
    const mercurySemiMajorAxis_KmE6 = 57.91; // 1E6 km
    const mercuryOrbitalEccentricity = 0.2056;
    const mercuryOrbitalPeriod_Days = 87.969;
    const sunGM_kME6_PerSec2 = 132712; //  1E6 km3/s2) https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html
    const sunMeanRadius_Km = 695700; // km
    const sunJ2 = 2e-7;

    let gm = sunGM_kME6_PerSec2 * 1E6 * convertSecondsToDays * convertSecondsToDays; // units KM and days
    let a = mercurySemiMajorAxis_KmE6 * 1E6 // units KM

    // Prograde perihelion precession for an equatorial orbit around an oblate Sun.
    let dOmega = 3 * (2 * Math.PI / mercuryOrbitalPeriod_Days) * sunMeanRadius_Km * sunMeanRadius_Km * sunJ2 / 2 / (mercurySemiMajorAxis_KmE6 * 1E6) / (mercurySemiMajorAxis_KmE6 * 1E6);
    dOmega = dOmega / Math.pow(1 - Math.pow(mercuryOrbitalEccentricity,2), 2);

    let skipDays = daysInAYear * yearsInACentury * mercurySkipCenturies;

    let model = new Model(gm, a, mercuryOrbitalEccentricity, dOmega, (a / 150).toFixed(1), skipDays, true, false);

    return model;
}

function getAnimationModel() {
    // pick numbers to give a "nice" animation
    let dOmega = -0.2 * Math.PI / 360;
    let model = new Model(3000, 150, 0.7, dOmega, 1, 0, false, false);

    return model;
}

function getCircleModel() {
    let GM = 200;
    let a = 100;

    // make the precession the same rate as n
    let dOmega = Math.sqrt(GM / Math.pow(a, 3)); // per day

    let model = new Model(GM, a, 0, dOmega, 1, 0, false, true);

    return model;
}

function clearAllCanvases() {
    clearMajorAxis();
    clearBackgroundCanvis();
    clearOrbitCanvis();
}

function clearMajorAxis() {
    axisContext.clearRect(0, 0, axisCanvas[0].width, axisCanvas[0].height);
}

function clearOrbitCanvis() {
    orbitContext.clearRect(0, 0, axisCanvas[0].width, axisCanvas[0].height);
}

function clearCircularCanvis() {
    circularContext.clearRect(0, 0, axisCanvas[0].width, axisCanvas[0].height);
}

function clearBackgroundCanvis() {
    backgroundContext.clearRect(0, 0, axisCanvas[0].width, axisCanvas[0].height);
}

function displayTimeElapsed(daysElapsed, asCenturies) {
    if (asCenturies) {
        let centuries = Math.floor(daysElapsed / daysInAYear / yearsInACentury);
        return centuries;
    }
    else {
        let years = Math.floor(daysElapsed / daysInAYear);
        return years;
    }
}

function convertRadiansToDegrees(radiansIn) {

    const sign = radiansIn < 0 ? "-" : "";
    var radians = Math.abs(radiansIn)
    var degrees = radians / 2 / Math.PI * 360;

    var arcDegrees = Math.floor(degrees);

    var minutes = (degrees - arcDegrees) * 60;

    var arcMinutes = Math.floor(minutes);

    var seconds = (minutes - arcMinutes);

    var arcSeconds = seconds.toFixed();

    var result = sign + arcDegrees.toString() + "\xB0 " + arcMinutes + "' " + arcSeconds + "'' ";

    return result;
}


