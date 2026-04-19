
class CalculatorEngine {
  constructor() {
    this.displayText = '0';
    this.memoryIndicator = false;
    this.grandTotalIndicator = false;
    this.constantIndicator = false;
    this.operationIndicator = '';

    this.roundingStyle = 'F';
    this.decimalStyle = 'F';

    this.currentValue = 0;
    this.storedValue = null;
    this.pendingOperation = null;
    this.inputBuffer = '0';
    this.isTyping = false;
    this.justEvaluated = false;

    this.memoryValue = 0;
    this.grandTotalValue = 0;

    this.constantOperation = null;
    this.constantOperand = null;
    this.lastExplicitOperand = null;
    this.constantUsesInputAsLeftOperand = false;
  }

  pressDigit(digit) {
    if (this.justEvaluated && this.pendingOperation == null && this.constantOperation == null) {
      this.inputBuffer = '0';
      this.currentValue = 0;
    }
    this.justEvaluated = false;
    if (!this.isTyping) {
      this.inputBuffer = digit === '.' ? '0.' : digit;
      this.isTyping = true;
    } else {
      if (digit === '.') {
        if (this.inputBuffer.includes('.')) return;
        this.inputBuffer += '.';
      } else {
        const digitCount = [...this.inputBuffer].filter(ch => /[0-9]/.test(ch)).length;
        if (digitCount >= 14) return;
        if (this.inputBuffer === '0') this.inputBuffer = digit;
        else if (this.inputBuffer === '-0') this.inputBuffer = '-' + digit;
        else this.inputBuffer += digit;
      }
    }
    this.syncBufferToValueIfPossible();
    this.displayText = this.formattedInputBuffer();
  }

  clearEntry() {
    this.inputBuffer = '0';
    this.currentValue = 0;
    this.isTyping = false;
    this.justEvaluated = false;
    this.refreshDisplay();
  }

  allClear() {
    this.currentValue = 0;
    this.storedValue = null;
    this.pendingOperation = null;
    this.inputBuffer = '0';
    this.isTyping = false;
    this.justEvaluated = false;
    this.constantOperation = null;
    this.constantOperand = null;
    this.lastExplicitOperand = null;
    this.constantUsesInputAsLeftOperand = false;
    this.operationIndicator = '';
    this.constantIndicator = false;
    this.grandTotalValue = 0;
    this.grandTotalIndicator = false;
    this.refreshDisplay();
  }

  backspace() {
    if (!this.isTyping) return;
    if (this.inputBuffer.length <= 1 || (this.inputBuffer.length === 2 && this.inputBuffer.startsWith('-'))) {
      this.inputBuffer = '0';
      this.currentValue = 0;
      this.isTyping = false;
    } else {
      this.inputBuffer = this.inputBuffer.slice(0, -1);
      if (this.inputBuffer === '-') this.inputBuffer = '0';
      this.syncBufferToValueIfPossible();
    }
    this.displayText = this.formattedInputBuffer();
  }

  toggleSign() {
    if (this.isTyping) {
      if (this.inputBuffer === '0') return;
      if (this.inputBuffer.startsWith('-')) this.inputBuffer = this.inputBuffer.slice(1);
      else this.inputBuffer = '-' + this.inputBuffer;
      this.syncBufferToValueIfPossible();
      this.displayText = this.formattedInputBuffer();
    } else {
      this.currentValue *= -1;
      if (this.pendingOperation == null) this.storedValue = this.currentValue;
      this.refreshDisplay();
    }
  }

  log10Value() {
    const value = this.currentInputValue();
    if (!(value > 0)) return this.error();
    this.currentValue = this.normalizedIntermediate(Math.log10(value));
    this.isTyping = false;
    this.justEvaluated = false;
    this.refreshDisplay();
  }

  naturalLogValue() {
    const value = this.currentInputValue();
    if (!(value > 0)) return this.error();
    this.currentValue = this.normalizedIntermediate(Math.log(value));
    this.isTyping = false;
    this.justEvaluated = false;
    this.refreshDisplay();
  }

  squareRoot() {
    const value = this.currentInputValue();
    if (!(value >= 0)) return this.error();
    this.currentValue = this.normalizedIntermediate(Math.sqrt(value));
    this.isTyping = false;
    this.justEvaluated = false;
    this.refreshDisplay();
  }

  grandTotalRecall() {
    this.currentValue = this.grandTotalValue;
    this.storedValue = null;
    this.pendingOperation = null;
    this.operationIndicator = '';
    this.isTyping = false;
    this.justEvaluated = true;
    this.grandTotalIndicator = this.grandTotalValue !== 0;
    this.refreshDisplay();
  }

  memoryClear() { this.memoryValue = 0; this.memoryIndicator = false; }
  memoryRecall() {
    this.currentValue = this.memoryValue;
    this.inputBuffer = this.formatForDisplay(this.memoryValue).replace(/,/g, '');
    this.isTyping = false;
    this.justEvaluated = true;
    this.memoryIndicator = this.memoryValue !== 0;
    this.displayText = this.formatForDisplay(this.memoryValue);
  }

  memoryAdd() {
    const value = this.evaluatedValueForMemoryOperation();
    this.memoryValue = this.normalizedIntermediate(this.memoryValue + value);
    this.memoryIndicator = this.memoryValue !== 0;
  }
  memorySubtract() {
    const value = this.evaluatedValueForMemoryOperation();
    this.memoryValue = this.normalizedIntermediate(this.memoryValue - value);
    this.memoryIndicator = this.memoryValue !== 0;
  }

  setOperation(op) {
    const operand = this.currentInputValue();

    if (this.pendingOperation && this.storedValue != null && this.isTyping) {
      this.currentValue = this.applyOperation(this.pendingOperation, this.storedValue, operand);
      this.storedValue = this.currentValue;
      this.lastExplicitOperand = operand;
      this.constantOperation = this.pendingOperation;
      this.constantOperand = operand;
      this.constantUsesInputAsLeftOperand = false;
      this.constantIndicator = true;
    } else if (this.storedValue == null) {
      this.storedValue = operand;
      this.currentValue = operand;
    }

    if (this.pendingOperation === op && !this.isTyping) {
      const stored = this.storedValue;
      if (stored != null) {
        this.constantOperation = op;
        this.constantOperand = stored;
        this.constantUsesInputAsLeftOperand = true;
        this.constantIndicator = true;
      }
    } else if (!(this.pendingOperation === op && !this.isTyping)) {
      this.constantOperation = null;
      this.constantOperand = null;
      this.constantUsesInputAsLeftOperand = false;
      this.constantIndicator = false;
    }

    this.pendingOperation = op;
    this.operationIndicator = op;
    this.isTyping = false;
    this.justEvaluated = false;
    this.refreshDisplay();
  }

  equals() {
    const operand = this.currentInputValue();

    if (this.pendingOperation && this.storedValue != null) {
      let result;
      if (this.isTyping) {
        if (this.constantIndicator && this.constantUsesInputAsLeftOperand && this.constantOperand != null) {
          result = this.applyOperation(this.pendingOperation, operand, this.constantOperand);
          this.constantOperation = this.pendingOperation;
          this.constantOperand = this.constantOperand;
          this.constantUsesInputAsLeftOperand = false;
          this.lastExplicitOperand = this.constantOperand;
        } else {
          result = this.applyOperation(this.pendingOperation, this.storedValue, operand);
          this.constantOperation = this.pendingOperation;
          this.constantOperand = operand;
          this.constantUsesInputAsLeftOperand = false;
          this.lastExplicitOperand = operand;
        }
      } else if (this.constantOperation && this.constantOperand != null && this.constantOperation === this.pendingOperation) {
        result = this.applyOperation(this.pendingOperation, this.currentValue, this.constantOperand);
      } else if (this.lastExplicitOperand != null) {
        result = this.applyOperation(this.pendingOperation, this.currentValue, this.lastExplicitOperand);
      } else {
        result = this.storedValue;
      }
      this.currentValue = result;
      this.grandTotalValue = this.normalizedIntermediate(this.grandTotalValue + result);
      this.grandTotalIndicator = this.grandTotalValue !== 0;
      this.storedValue = result;
      this.pendingOperation = null;
      this.operationIndicator = '';
      this.isTyping = false;
      this.justEvaluated = true;
      this.refreshDisplay();
      return;
    }

    if (this.constantOperation && this.constantOperand != null) {
      this.currentValue = this.applyOperation(this.constantOperation, this.currentValue, this.constantOperand);
      this.storedValue = this.currentValue;
      this.grandTotalValue = this.normalizedIntermediate(this.grandTotalValue + this.currentValue);
      this.grandTotalIndicator = this.grandTotalValue !== 0;
      this.isTyping = false;
      this.justEvaluated = true;
      this.refreshDisplay();
      return;
    }

    const value = this.currentInputValue();
    this.currentValue = value;
    this.grandTotalValue = this.normalizedIntermediate(this.grandTotalValue + value);
    this.grandTotalIndicator = this.grandTotalValue !== 0;
    this.isTyping = false;
    this.justEvaluated = true;
    this.refreshDisplay();
  }

  evaluatedValueForMemoryOperation() {
    if (this.pendingOperation && this.storedValue != null && this.isTyping) {
      const operand = this.currentInputValue();
      const result = this.applyOperation(this.pendingOperation, this.storedValue, operand);
      this.currentValue = result;
      this.storedValue = result;
      this.pendingOperation = null;
      this.operationIndicator = '';
      this.isTyping = false;
      this.justEvaluated = true;
      this.refreshDisplay();
      return result;
    }
    return this.currentInputValue();
  }

  currentInputValue() {
    if (this.isTyping) {
      const v = Number(this.inputBuffer);
      if (Number.isFinite(v)) return v;
    }
    return this.currentValue;
  }

  syncBufferToValueIfPossible() {
    const v = Number(this.inputBuffer);
    if (Number.isFinite(v)) this.currentValue = v;
  }

  refreshDisplay() { this.displayText = this.formatForDisplay(this.currentValue); }

  formattedInputBuffer() {
    const raw = this.inputBuffer;
    const isNegative = raw.startsWith('-');
    const unsigned = isNegative ? raw.slice(1) : raw;
    const parts = unsigned.split('.');
    const integerPart = parts[0] || '0';
    const fractionPart = parts.length > 1 ? parts[1] : null;
    const hasTrailingDot = unsigned.endsWith('.');
    let formattedInt = this.formatInteger(integerPart);
    if (isNegative && !(formattedInt === '0' && fractionPart == null && !hasTrailingDot)) formattedInt = '-' + formattedInt;
    if (hasTrailingDot) return formattedInt + '.';
    if (fractionPart != null) return formattedInt + '.' + fractionPart;
    return formattedInt;
  }

  applyOperation(op, lhs, rhs) {
    let rawResult;
    switch (op) {
      case '+': rawResult = lhs + rhs; break;
      case '−': rawResult = lhs - rhs; break;
      case '×': rawResult = lhs * rhs; break;
      case '÷': if (rhs === 0) return this.error(lhs); rawResult = lhs / rhs; break;
      default: rawResult = lhs;
    }
    return this.normalizedIntermediate(rawResult);
  }

  normalizedIntermediate(value) {
    if (!Number.isFinite(value) || value === 0) return Number.isFinite(value) ? 0 : value;
    const sign = value < 0 ? -1 : 1;
    let mag = Math.abs(value);
    const exponent = Math.floor(Math.log10(mag));
    const scale = 13 - exponent;
    const factor = Math.pow(10, scale);
    const rounded = Math.trunc(mag * factor) / factor;
    return sign * rounded;
  }

  rounded(value) {
    const scale = this.decimalScale();
    if (scale == null || this.roundingStyle === 'F') return value;
    const factor = Math.pow(10, scale);
    if (this.roundingStyle === 'CUT') return (value < 0 ? Math.ceil(value * factor) : Math.floor(value * factor)) / factor;
    return Math.round(value * factor) / factor;
  }

  decimalScale() {
    const map = { '4':4, '3':3, '2':2, '1':1, '0':0, 'ADD2':2, 'F':null };
    return map[this.decimalStyle];
  }

  formatForDisplay(value) {
    const adjusted = this.rounded(value);
    const absString = Math.abs(adjusted).toString();
    const integerPart = absString.split('.')[0] || '0';
    const integerDigits = Math.max(1, integerPart.replace(/\D/g,'').length);
    const availableFractionDigits = Math.max(0, 14 - Math.min(integerDigits, 14));

    let minFrac = 0, maxFrac = availableFractionDigits;
    const scale = this.decimalScale();
    if (scale != null && this.roundingStyle !== 'F') {
      const fitted = Math.min(scale, availableFractionDigits);
      minFrac = this.decimalStyle === 'ADD2' ? Math.min(2, fitted) : 0;
      maxFrac = fitted;
    } else if (this.decimalStyle === 'ADD2') {
      const fitted = Math.min(2, availableFractionDigits);
      minFrac = fitted;
      maxFrac = fitted;
    }

    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: minFrac,
      maximumFractionDigits: maxFrac,
      useGrouping: true
    }).format(adjusted);
  }

  formatInteger(str) {
    const n = Number(str || '0');
    return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0, useGrouping: true }).format(n);
  }

  error(fallback = null) {
    this.displayText = 'Error';
    return fallback ?? this.currentValue;
  }
}

const engine = new CalculatorEngine();

const display = document.getElementById('display');
const indM = document.getElementById('ind-m');
const indGT = document.getElementById('ind-gt');
const indK = document.getElementById('ind-k');
const opIndicator = document.getElementById('op-indicator');
const roundingEl = document.getElementById('rounding');
const decimalEl = document.getElementById('decimal');

function render() {
  display.textContent = engine.displayText;
  indM.classList.toggle('on', engine.memoryIndicator);
  indGT.classList.toggle('on', engine.grandTotalIndicator);
  indK.classList.toggle('on', engine.constantIndicator);
  opIndicator.textContent = engine.operationIndicator || ' ';
}

function renderSegmented(container, values, current, onClick, extraClass='') {
  container.className = 'segmented ' + extraClass;
  container.innerHTML = '';
  values.forEach(v => {
    const b = document.createElement('button');
    b.className = 'seg-btn' + (v === current ? ' active' : '');
    b.textContent = v;
    b.addEventListener('click', () => onClick(v));
    container.appendChild(b);
  });
}

renderSegmented(roundingEl, ['F','CUT','5/4'], engine.roundingStyle, v => { engine.roundingStyle = v; engine.refreshDisplay(); renderAll(); }, 'rounding');
renderSegmented(decimalEl, ['4','3','2','1','0','ADD2','F'], engine.decimalStyle, v => { engine.decimalStyle = v; engine.refreshDisplay(); renderAll(); }, 'decimal');

function renderAll() {
  renderSegmented(roundingEl, ['F','CUT','5/4'], engine.roundingStyle, v => { engine.roundingStyle = v; engine.refreshDisplay(); renderAll(); }, 'rounding');
  renderSegmented(decimalEl, ['4','3','2','1','0','ADD2','F'], engine.decimalStyle, v => { engine.decimalStyle = v; engine.refreshDisplay(); renderAll(); }, 'decimal');
  render();
}

function handleAction(action) {
  switch (action) {
    case 'log': engine.log10Value(); break;
    case 'ln': engine.naturalLogValue(); break;
    case 'sqrt': engine.squareRoot(); break;
    case 'backspace': engine.backspace(); break;
    case 'mc': engine.memoryClear(); break;
    case 'mr': engine.memoryRecall(); break;
    case 'mminus': engine.memorySubtract(); break;
    case 'mplus': engine.memoryAdd(); break;
    case 'sign': engine.toggleSign(); break;
    case 'ce': engine.clearEntry(); break;
    case 'ac': engine.allClear(); break;
    case 'doublezero': engine.pressDigit('0'); engine.pressDigit('0'); break;
    case 'equals': engine.equals(); break;
    case 'gt': engine.grandTotalRecall(); break;
  }
  render();
}

document.querySelectorAll('[data-digit]').forEach(btn => btn.addEventListener('click', () => { engine.pressDigit(btn.dataset.digit); render(); }));
document.querySelectorAll('[data-op]').forEach(btn => btn.addEventListener('click', () => { engine.setOperation(btn.dataset.op); render(); }));
document.querySelectorAll('[data-action]').forEach(btn => btn.addEventListener('click', () => handleAction(btn.dataset.action)));

window.addEventListener('keydown', (e) => {
  const k = e.key;
  if (/^[0-9]$/.test(k)) { engine.pressDigit(k); render(); }
  else if (k === '.') { engine.pressDigit('.'); render(); }
  else if (k === 'Enter' || k === '=') { engine.equals(); render(); }
  else if (k === '+') { engine.setOperation('+'); render(); }
  else if (k === '-') { engine.setOperation('−'); render(); }
  else if (k === '*') { engine.setOperation('×'); render(); }
  else if (k === '/') { e.preventDefault(); engine.setOperation('÷'); render(); }
  else if (k === 'Backspace') { engine.backspace(); render(); }
  else if (k.toLowerCase() === 'c') { engine.clearEntry(); render(); }
  else if (k === 'Escape') { engine.allClear(); render(); }
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./service-worker.js').catch(() => {}));
}

renderAll();


// Keep input responsive: rely on viewport/CSS to suppress zoom,
// and avoid global touch blockers that can swallow rapid taps.
