
  var bufferView;

  function wasm2js_memory_copy(dest, source, size) {
    // TODO: traps on invalid things
    bufferView.copyWithin(dest, source, source + size);
  }
      
function asmFunc(imports) {
 var buffer = new ArrayBuffer(0);
 var HEAP8 = new Int8Array(buffer);
 var HEAP16 = new Int16Array(buffer);
 var HEAP32 = new Int32Array(buffer);
 var HEAPU8 = new Uint8Array(buffer);
 var HEAPU16 = new Uint16Array(buffer);
 var HEAPU32 = new Uint32Array(buffer);
 var HEAPF32 = new Float32Array(buffer);
 var HEAPF64 = new Float64Array(buffer);
 var Math_imul = Math.imul;
 var Math_fround = Math.fround;
 var Math_abs = Math.abs;
 var Math_clz32 = Math.clz32;
 var Math_min = Math.min;
 var Math_max = Math.max;
 var Math_floor = Math.floor;
 var Math_ceil = Math.ceil;
 var Math_trunc = Math.trunc;
 var Math_sqrt = Math.sqrt;
 function $0($0_1, $1_1, $2, $3, $4, $5, $6, $7, $8) {
  var $9 = Math_fround(0), $10 = Math_fround(0), $11 = Math_fround(0), $12 = Math_fround(0), $13 = 0, $14 = Math_fround(0), $15 = Math_fround(0), $16 = 0, $17 = 0, $18 = Math_fround(0), $19 = Math_fround(0), $20 = 0, $21 = 0, $22 = Math_fround(0), $23 = Math_fround(0), $24 = 0, $25 = 0, $26 = Math_fround(0), $27 = Math_fround(0), $28 = 0, $29 = 0, $30 = Math_fround(0), $31 = Math_fround(0), $32 = Math_fround(0), $33 = 0, $34 = Math_fround(0), $35 = Math_fround(0), $36 = Math_fround(0), $37 = Math_fround(0), $38 = Math_fround(0), $39 = Math_fround(0), $40 = Math_fround(0), $41 = Math_fround(0);
  $18 = Math_fround(Math_fround(1.0) / HEAPF32[$0_1 + 8 >> 2]);
  $14 = Math_fround($4 | 0);
  $22 = Math_fround(Math_fround(Math_fround(Math_fround(HEAPF32[$0_1 >> 2] * $18) + Math_fround(1.0)) * $14) * Math_fround(.5));
  $11 = Math_fround(Math_fround(1.0) / HEAPF32[$1_1 + 8 >> 2]);
  $15 = Math_fround(Math_fround(Math_fround(Math_fround(HEAPF32[$1_1 >> 2] * $11) + Math_fround(1.0)) * $14) * Math_fround(.5));
  $9 = Math_fround(Math_fround(1.0) / HEAPF32[$2 + 8 >> 2]);
  $10 = Math_fround(Math_fround(Math_fround(Math_fround(HEAPF32[$2 >> 2] * $9) + Math_fround(1.0)) * $14) * Math_fround(.5));
  $13 = ~~Math_fround(Math_max($22, Math_fround(Math_max($15, $10)))) + 1 | 0;
  $28 = ($4 | 0) < ($13 | 0) ? $4 : $13;
  $13 = ~~Math_fround(Math_min(Math_fround(Math_min($10, $15)), $22));
  $13 = ($13 | 0) >= 0 ? $13 : 0;
  $12 = Math_fround($5 | 0);
  $14 = Math_fround(Math_fround(Math_fround(Math_fround(1.0) - Math_fround(HEAPF32[$0_1 + 4 >> 2] * $18)) * $12) * Math_fround(.5));
  $19 = Math_fround(Math_fround(Math_fround(Math_fround(1.0) - Math_fround(HEAPF32[$1_1 + 4 >> 2] * $11)) * $12) * Math_fround(.5));
  $12 = Math_fround(Math_fround(Math_fround(Math_fround(1.0) - Math_fround(HEAPF32[$2 + 4 >> 2] * $9)) * $12) * Math_fround(.5));
  $16 = ~~Math_fround(Math_min($14, Math_fround(Math_min($19, $12))));
  $16 = ($16 | 0) >= 0 ? $16 : 0;
  $20 = ~~Math_fround(Math_max(Math_fround(Math_max($12, $19)), $14)) + 1 | 0;
  $29 = ($5 | 0) < ($20 | 0) ? $5 : $20;
  if (($28 | 0) <= ($13 | 0) | ($16 | 0) >= ($29 | 0)) {
   return
  }
  $30 = Math_fround($15 - $22);
  $12 = Math_fround($12 - $14);
  $31 = Math_fround($10 - $22);
  $19 = Math_fround($19 - $14);
  $15 = Math_fround(Math_fround($30 * $12) - Math_fround($31 * $19));
  if (Math_fround(Math_abs($15)) < Math_fround(9.999999747378752e-06)) {
   return
  }
  $34 = Math_fround($12 / $15);
  $35 = Math_fround(Math_fround(-$19) / $15);
  $26 = Math_fround(HEAPF32[$0_1 + 12 >> 2] * $18);
  $36 = Math_fround(Math_fround(HEAPF32[$1_1 + 12 >> 2] * $11) - $26);
  $27 = Math_fround(HEAPF32[$0_1 + 16 >> 2] * $18);
  $37 = Math_fround(Math_fround(HEAPF32[$1_1 + 16 >> 2] * $11) - $27);
  $38 = Math_fround(Math_fround(HEAPF32[$2 + 12 >> 2] * $9) - $26);
  $39 = Math_fround(Math_fround(HEAPF32[$2 + 16 >> 2] * $9) - $27);
  $40 = Math_fround($11 - $18);
  $41 = Math_fround($9 - $18);
  while (1) {
   if (($16 | 0) < ($29 | 0)) {
    $9 = Math_fround(Math_fround(Math_fround($13 | 0) + Math_fround(.5)) - $22);
    $10 = Math_fround(Math_fround(Math_fround($16 | 0) + Math_fround(.5)) - $14);
    $11 = Math_fround(Math_fround(Math_fround($9 * $12) - Math_fround($10 * $31)) / $15);
    $9 = Math_fround(Math_fround(Math_fround($10 * $30) - Math_fround($9 * $19)) / $15);
    $0_1 = ($13 + Math_imul($4, $16) << 2) + $3 | 0;
    $1_1 = $13;
    while (1) {
     if (($1_1 | 0) < ($28 | 0)) {
      label$7 : {
       if ($9 < Math_fround(-9.999999747378752e-06) | $11 < Math_fround(-9.999999747378752e-06) | Math_fround($11 + $9) > Math_fround(1.0000100135803223)) {
        break label$7
       }
       $10 = Math_fround(Math_fround($18 + Math_fround($11 * $40)) + Math_fround($9 * $41));
       $2 = (Math_imul($4, $5) << 2) + $0_1 | 0;
       if ($10 <= HEAPF32[$2 >> 2]) {
        break label$7
       }
       HEAPF32[$2 >> 2] = $10;
       $23 = Math_fround($8 | 0);
       $23 = Math_fround(Math_min(Math_fround($23 + Math_fround(-1.0099999904632568)), Math_fround(Math_max(Math_fround(Math_fround(Math_fround(Math_fround(1.0) - Math_fround(Math_fround(Math_fround($27 + Math_fround($11 * $37)) + Math_fround($9 * $39)) / $10)) * $23) + Math_fround(-.5)), Math_fround(0.0)))));
       $21 = ~~$23;
       $32 = Math_fround($7 | 0);
       $10 = Math_fround(Math_min(Math_fround($32 + Math_fround(-1.0099999904632568)), Math_fround(Math_max(Math_fround(Math_fround(Math_fround(Math_fround(Math_fround($26 + Math_fround($11 * $36)) + Math_fround($9 * $38)) / $10) * $32) + Math_fround(-.5)), Math_fround(0.0)))));
       $2 = ~~$10;
       $17 = (Math_imul($21, $7) + $2 << 2) + $6 | 0;
       $24 = HEAP32[$17 >> 2];
       $2 = ~~Math_fround(Math_fround($10 - Math_fround($2 | 0)) * Math_fround(256.0)) >>> 0;
       $20 = 256 - $2 | 0;
       $25 = HEAP32[$17 + 4 >> 2];
       $24 = Math_imul($24 & 16711935, $20) + Math_imul($25 & 16711935, $2) >>> 8 & 16711935 | Math_imul($20, $24 & 65280) + Math_imul($25 & 65280, $2) >>> 8 & 65280;
       $21 = ~~Math_fround(Math_fround($23 - Math_fround($21 | 0)) * Math_fround(256.0)) >>> 0;
       $25 = 256 - $21 | 0;
       $17 = $17 + ($7 << 2) | 0;
       $33 = HEAP32[$17 >> 2];
       $17 = HEAP32[$17 + 4 >> 2];
       $2 = Math_imul($20, $33 & 16711935) + Math_imul($17 & 16711935, $2) >>> 8 & 16711935 | Math_imul($20, $33 & 65280) + Math_imul($17 & 65280, $2) >>> 8 & 65280;
       HEAP32[$0_1 >> 2] = Math_imul($24 & 16711935, $25) + Math_imul($2 & 16711935, $21) >>> 8 & 16711935 | Math_imul($25, $24 & 65280) + Math_imul($2 & 65280, $21) >>> 8 & 65280 | -16777216;
      }
      $1_1 = $1_1 + 1 | 0;
      $0_1 = $0_1 + 4 | 0;
      $11 = Math_fround($11 + $34);
      $9 = Math_fround($9 + $35);
      continue;
     }
     break;
    };
    $16 = $16 + 1 | 0;
    continue;
   }
   break;
  };
 }
 
 function $1($0_1, $1_1, $2, $3, $4, $5, $6, $7, $8) {
  $0_1 = $0_1 | 0;
  $1_1 = $1_1 | 0;
  $2 = $2 | 0;
  $3 = $3 | 0;
  $4 = $4 | 0;
  $5 = $5 | 0;
  $6 = $6 | 0;
  $7 = $7 | 0;
  $8 = $8 | 0;
  var $9 = 0, $10 = 0, $11 = 0, $12 = 0, $13 = Math_fround(0), $14 = Math_fround(0), $15 = 0, $16 = 0, $17 = Math_fround(0), $18 = 0;
  $16 = $1_1;
  while (1) {
   if ((Math_imul($2, 20) + $1_1 | 0) > ($16 | 0)) {
    $15 = 31;
    $12 = 0;
    while (1) {
     if (($12 | 0) < 60) {
      $9 = $12 + $16 | 0;
      $13 = HEAPF32[$9 >> 2];
      $14 = HEAPF32[$9 + 4 >> 2];
      $17 = HEAPF32[$9 + 8 >> 2];
      $10 = 0;
      while (1) {
       if (($10 | 0) < 12) {
        $11 = $0_1 + $10 | 0;
        HEAPF32[(($0_1 - -64 | 0) + $12 | 0) + $10 >> 2] = Math_fround(Math_fround(Math_fround($13 * HEAPF32[$11 >> 2]) + Math_fround($14 * HEAPF32[$11 + 12 >> 2])) + Math_fround($17 * HEAPF32[$11 + 24 >> 2])) + HEAPF32[$11 + 36 >> 2];
        $10 = $10 + 4 | 0;
        continue;
       }
       break;
      };
      $11 = ($0_1 - -64 | 0) + $12 | 0;
      $14 = HEAPF32[$11 >> 2];
      $13 = HEAPF32[$11 + 8 >> 2];
      $17 = Math_fround(-$13);
      $10 = $13 < $14 | ($14 < $17 ? 2 : 0);
      $14 = HEAPF32[$11 + 4 >> 2];
      $15 = ($10 | ($14 > $13 ? 4 : 0) | ($14 < $17 ? 8 : 0) | ($13 < Math_fround(.04500000178813934) ? 16 : 0)) & $15;
      $10 = HEAPU8[$9 + 16 | 0] | HEAPU8[$9 + 17 | 0] << 8 | (HEAPU8[$9 + 18 | 0] << 16 | HEAPU8[$9 + 19 | 0] << 24);
      $9 = HEAPU8[$9 + 12 | 0] | HEAPU8[$9 + 13 | 0] << 8 | (HEAPU8[$9 + 14 | 0] << 16 | HEAPU8[$9 + 15 | 0] << 24);
      HEAP8[$11 + 12 | 0] = $9;
      HEAP8[$11 + 13 | 0] = $9 >>> 8;
      HEAP8[$11 + 14 | 0] = $9 >>> 16;
      HEAP8[$11 + 15 | 0] = $9 >>> 24;
      HEAP8[$11 + 16 | 0] = $10;
      HEAP8[$11 + 17 | 0] = $10 >>> 8;
      HEAP8[$11 + 18 | 0] = $10 >>> 16;
      HEAP8[$11 + 19 | 0] = $10 >>> 24;
      $12 = $12 + 20 | 0;
      continue;
     }
     break;
    };
    if (!$15) {
     $9 = $0_1 + 128 | 0;
     $10 = $9;
     $15 = 0;
     while (1) {
      if (($15 | 0) < 60) {
       $12 = $0_1 - -64 | 0;
       $11 = $12 + $15 | 0;
       $18 = $12 + (($15 + 20 | 0) % 60 | 0) | 0;
       $14 = HEAPF32[$18 + 8 >> 2];
       $13 = HEAPF32[$11 + 8 >> 2];
       if ($13 >= Math_fround(.04500000178813934)) {
        wasm2js_memory_copy($10, $11, 20);
        $10 = $10 + 20 | 0;
       }
       if (($13 < Math_fround(.04500000178813934) | 0) != ($14 < Math_fround(.04500000178813934) | 0)) {
        $13 = Math_fround(Math_fround(Math_fround(.04500000178813934) - $13) / Math_fround($14 - $13));
        $12 = 0;
        while (1) {
         if (($12 | 0) < 20) {
          HEAPF32[$10 + $12 >> 2] = Math_fround(HEAPF32[$11 + $12 >> 2] * Math_fround(Math_fround(1.0) - $13)) + Math_fround(HEAPF32[$12 + $18 >> 2] * $13);
          $12 = $12 + 4 | 0;
          continue;
         }
         break;
        };
        $10 = $10 + 20 | 0;
       }
       $15 = $15 + 20 | 0;
       continue;
      }
      break;
     };
     if (($10 - $9 | 0) >= 60) {
      $0($9, $9 + 20 | 0, $9 + 40 | 0, $3, $4, $5, $6, $7, $8)
     }
     if (($10 - $9 | 0) == 80) {
      $0($9, $9 + 40 | 0, $9 + 60 | 0, $3, $4, $5, $6, $7, $8)
     }
    }
    $16 = $16 + 60 | 0;
    continue;
   }
   break;
  };
 }
 
 bufferView = HEAPU8;
 function __wasm_memory_size() {
  return buffer.byteLength / 65536 | 0;
 }
 
 function __wasm_memory_grow(pagesToAdd) {
  pagesToAdd = pagesToAdd | 0;
  var oldPages = __wasm_memory_size() | 0;
  var newPages = oldPages + pagesToAdd | 0;
  if ((oldPages < newPages) && (newPages < 65536)) {
   var newBuffer = new ArrayBuffer(Math_imul(newPages, 65536));
   var newHEAP8 = new Int8Array(newBuffer);
   newHEAP8.set(HEAP8);
   HEAP8 = new Int8Array(newBuffer);
   HEAP16 = new Int16Array(newBuffer);
   HEAP32 = new Int32Array(newBuffer);
   HEAPU8 = new Uint8Array(newBuffer);
   HEAPU16 = new Uint16Array(newBuffer);
   HEAPU32 = new Uint32Array(newBuffer);
   HEAPF32 = new Float32Array(newBuffer);
   HEAPF64 = new Float64Array(newBuffer);
   buffer = newBuffer;
   bufferView = HEAPU8;
  }
  return oldPages;
 }
 
 return {
  "draw": $1, 
  "memory": Object.create(Object.prototype, {
   "grow": {
    "value": __wasm_memory_grow
   }, 
   "buffer": {
    "get": function () {
     return buffer;
    }
    
   }
  })
 };
}

var retasmFunc = asmFunc({
});
export var draw = retasmFunc.draw;
export var memory = retasmFunc.memory;
