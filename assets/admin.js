(function($){
  // Простий namespacing
  const NS = 'copyPasteToolsForAcf';
  const STORAGE_KEY = 'copyPasteToolsForAcfBufferV1';
  const STORAGE_TYPE_FULL = 'full';
  const STORAGE_TYPE_PARTIAL = 'partial';

  function encodeBuffer(obj){
    try {
      return JSON.stringify(obj, null, 2);
    } catch(e){
      return '';
    }
  }

  function decodeBuffer(str){
    try {
      return JSON.parse(str);
    } catch(e){
      return null;
    }
  }

  // === Validation helpers ===
  function isValidEmail(value){
    if(typeof value !== 'string') return false;
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(value.trim());
  }

  

  function isValidNumber(value){
    if(Array.isArray(value)) return false;
    if(value === '' || value === null || value === undefined) return false;
    return !isNaN(Number(value));
  }

  // Returns { ok: boolean, value: any } after validating against input type/options
  function validateForInput($input, incomingValue){
    if(!$input || !$input.length) return { ok: true, value: incomingValue };
    const tag = ($input.prop('tagName') || '').toLowerCase();
    const type = ($input.attr('type') || '').toLowerCase();

    // Select: allow only options that exist
    if(tag === 'select'){
      if($input.prop('multiple')){
        const values = Array.isArray(incomingValue) ? incomingValue.map(String) : [String(incomingValue)];
        const allowed = values.filter(v => $input.find('option[value="'+v.replace(/"/g,'\\"')+'"]').length > 0);
        return { ok: allowed.length > 0, value: allowed };
      } else {
        const v = String(incomingValue);
        const exists = $input.find('option[value="'+v.replace(/"/g,'\\"')+'"]').length > 0;
        return { ok: exists, value: v };
      }
    }

    // Checkbox/Radio: allow only if an input with same value exists
    if(type === 'checkbox' || type === 'radio'){
      if(Array.isArray(incomingValue)){
        const values = incomingValue.map(String);
        const allowed = values.filter(v => $input.closest('[data-name]').find('input[type="'+type+'"][value="'+v.replace(/"/g,'\\"')+'"]').length > 0);
        return { ok: allowed.length > 0, value: allowed };
      } else {
        const v = String(incomingValue);
        const exists = $input.closest('[data-name]').find('input[type="'+type+'"][value="'+v.replace(/"/g,'\\"')+'"]').length > 0;
        return { ok: exists, value: v };
      }
    }

    // Email/URL/Number format validation
    if(type === 'email'){
      return { ok: isValidEmail(incomingValue), value: incomingValue };
    }
    // URL: більше не валідовуємо тут
    if(type === 'number'){
      return { ok: isValidNumber(incomingValue), value: incomingValue };
    }

    return { ok: true, value: incomingValue };
  }

  async function readClipboardBuffer(){
    // 1) Спочатку пробуємо системний буфер обміну (для крос-сайт підтримки)
    try {
      if(navigator.clipboard && navigator.clipboard.readText){
        const text = await navigator.clipboard.readText();
        const fromClipboard = decodeBuffer(text || '');
        
        if(fromClipboard && fromClipboard.ns === NS && fromClipboard.payload){
          // кешуємо у sessionStorage для швидкості
          window.sessionStorage.setItem(STORAGE_KEY, text);
          return fromClipboard;
        }
      }
    } catch(e){
    }
    
    // 2) Fallback до local session storage
    const localValue = window.sessionStorage.getItem(STORAGE_KEY) || '';
    let data = decodeBuffer(localValue);
    
    if(data && data.ns === NS && data.payload){
      return data;
    }
    
    return null;
  }

  function writeClipboardBuffer(payload, mode){
    window.sessionStorage.removeItem(STORAGE_KEY);
    
    const data = { ns: NS, mode: mode || STORAGE_TYPE_FULL, payload };
    const encoded = encodeBuffer(data);
    
    window.sessionStorage.setItem(STORAGE_KEY, encoded);
    
    // також запис у системний буфер (асинхронно, без await)
    try{
      if(navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(encoded).catch(function(e){});
      }
    }catch(e){}
  }

  function clearClipboardBuffer(){
    window.sessionStorage.removeItem(STORAGE_KEY);
  }

  async function hasValidBuffer(){
    const buffer = await readClipboardBuffer();
    return !!buffer;
  }

  // Збір значень поля ACF рекурсивно
  function collectFieldValue($field, options){
    const type = $field.data('type');
    const name = $field.data('name');

    // Для медіа полів збираємо ID або URL
    if(type === 'image' || type === 'gallery' || type === 'file'){
      if(options.excludeMedia === true){
      return { name, type, skipped: true };
      }
      
      let mediaValue = null;
      
      // Спробуємо через ACF API
      let fieldKey = null;
      try {
        if(window.acf){
          const field = window.acf.getField($field);
          if(field){ 
            mediaValue = field.val();
            fieldKey = field.get('key');
          }
        }
      } catch(e){}
      
      // Fallback до DOM
      if(mediaValue === null || mediaValue === undefined){
        // Для image - шукаємо data-id або src
        if(type === 'image'){
          const $img = $field.find('img').first();
          if($img.length){
            mediaValue = $img.attr('data-id') || $img.attr('src') || $img.data('id');
          }
        }
        // Для gallery - збираємо масив ID
        else if(type === 'gallery'){
          const $imgs = $field.find('img');
          const galleryIds = [];
          $imgs.each(function(){
            const id = $(this).attr('data-id') || $(this).data('id');
            if(id) galleryIds.push(id);
          });
          mediaValue = galleryIds.length > 0 ? galleryIds : null;
        }
        // Для file - шукаємо посилання або ID
        else if(type === 'file'){
          const $link = $field.find('a').first();
          if($link.length){
            mediaValue = $link.attr('href') || $link.data('id');
          }
        }
      }
      
      return { name, type, value: mediaValue, fieldKey: fieldKey };
    }

    // Для репітерів/групи/гнучких полів — рекурсія
    if(type === 'repeater' || type === 'group' || type === 'flexible_content'){
      const children = [];
      
      if(type === 'repeater'){
        // Для repeater - завжди використовуємо DOM, бо ACF API повертає тільки кількість рядків
        const $realRows = $field.find('tbody tr.acf-row[data-id]').filter(function(){
          const rowId = $(this).attr('data-id');
          return rowId && rowId.startsWith('row-') && rowId !== 'acfcloneindex';
        });
        
        $realRows.each(function(){
          const $row = $(this);
          const rowId = $row.attr('data-id');
          const rowFields = [];
          
          // Збираємо поля в рядку - працюємо напряму з DOM
          $row.find('td.acf-field[data-name][data-type]').each(function(){
            const $fieldCell = $(this);
            const fieldName = $fieldCell.attr('data-name');
            const fieldType = $fieldCell.attr('data-type');
            
            // Збираємо значення напряму з input/textarea
            let fieldValue = null;
            const $input = $fieldCell.find('input, textarea, select').first();
            
            if($input.length){
              fieldValue = $input.val();
            }
            
            if(fieldValue !== null){
              rowFields.push({
                name: fieldName,
                type: fieldType,
                value: fieldValue
              });
            }
          });
          
          if(rowFields.length > 0){
            children.push({
              rowId: rowId,
              fields: rowFields
            });
          }
        });
      } else if(type === 'group'){
        // Для group - збираємо всі поля групи
      $field.find('> .acf-input [data-type][data-name]').each(function(){
          const $childField = $(this);
          // Перевіряємо, що це дійсно дочірнє поле цієї групи
          if($childField.closest('[data-type="group"]').is($field)){
            const childValue = collectFieldValue($childField, options);
            children.push(childValue);
          }
        });
      } else if(type === 'flexible_content'){
        // Для flexible_content - збираємо всі лейаути
        $field.find('.acf-layout, .layout[data-layout]').each(function(){
          const $layout = $(this);
          const layoutName = $layout.attr('data-layout');
          const layoutChildren = [];
          
          // Збираємо поля в кожному лейауті
          $layout.find('[data-type][data-name]').each(function(){
        const $childField = $(this);
            // Перевіряємо, що це дійсно дочірнє поле цього flexible_content
            if($childField.closest('[data-type="flexible_content"]').is($field)){
              const childValue = collectFieldValue($childField, options);
              layoutChildren.push(childValue);
            }
          });
          
          if(layoutChildren.length > 0){
            children.push({
              layout: layoutName,
              fields: layoutChildren
            });
          }
        });
      }
      
      return { name, type, children };
    }

    // Для простих інпутів — спочатку ACF API, потім fallback до DOM
    let value = null;
    
    // 1. Спробуємо ACF API
    try {
      if(window.acf){
        const field = window.acf.getField($field);
        if(field){ 
          value = field.val();
        }
      }
    } catch(e){
      // Мовчки fallback до DOM
    }
    
    // 2. Fallback до DOM, якщо ACF API не спрацював
    if(value === null || value === undefined || value === ''){
      // Прямий пошук input/textarea/select елементів
      let $input = $field.find('input, select, textarea').first();
      if(!$input.length) {
        $input = $field.find('[type="text"], [type="email"], [type="url"], [type="number"], [type="tel"], textarea, select').first();
      }
      if(!$input.length) {
        // Спробуємо знайти в дочірніх елементах
        $input = $field.find('.acf-input input, .acf-input textarea, .acf-input select').first();
      }
      
      if($input.length) {
      value = $input.val();
      }
    }

    return { name, type, value };
  }

  function collectBlock($metaBox){
    const title = $metaBox.find('.hndle, .handlediv + .hndle, .acf-field-group-title').first().text().trim();
    const fields = [];

    // Збираємо тільки поля верхнього рівня
    $metaBox.find('[data-type][data-name]').each(function(){
      const $f = $(this);
      // Перевіряємо, що це поле верхнього рівня (не вкладене в інше поле)
      if($f.parents('[data-type][data-name]').length > 0){
        return; // уникаємо вкладені дублікати — верхній рівень збере рекурсивно
      }

      const fieldValue = collectFieldValue($f, collectBlock.options || {});
      fields.push(fieldValue);
    });

    return { title, fields };
  }

  function validateStructure(current, buffer){
    if(!buffer || !Array.isArray(buffer.fields)) return { ok:false, reason:'Порожній буфер або некоректний формат.' };
    
    const currentNames = new Set(current.fields.map(f=>f.name));
    const bufferNames = new Set(buffer.fields.map(f=>f.name));
    
    // Знаходимо спільні поля (ті, що є і в поточному, і в буфері)
    const commonFields = new Set([...currentNames].filter(name => bufferNames.has(name)));
    
    // Якщо немає спільних полів взагалі
    if(commonFields.size === 0) {
      return { ok:false, reason:'Немає спільних полів для вставки.' };
    }
    
    // Якщо є хоча б одне спільне поле - дозволяємо вставку
    return { ok:true, commonFields: [...commonFields] };
  }

  function applyValueToField($field, item){
    const type = $field.data('type');
    const name = $field.data('name');
    

    if(item.skipped) {
      return; // нічого не робимо
    }

    // Для медіа полів застосовуємо значення
    if(type === 'image' || type === 'gallery' || type === 'file'){
      if(item.value === undefined || item.value === null) return;
      
      // Якщо режим часткового копіювання - пропускаємо медіа
      if(collectBlock.options && collectBlock.options.excludeMedia) {
        return;
      }
      
      
      let applied = false;
      
      // Конвертуємо значення в правильний формат
      let mediaValue = item.value;
      
      // Для image - конвертуємо рядок в число якщо це ID
      if(type === 'image' && typeof mediaValue === 'string' && /^\d+$/.test(mediaValue)){
        mediaValue = parseInt(mediaValue, 10);
      }
      
      // Для gallery - конвертуємо масив рядків в масив чисел
      if(type === 'gallery' && Array.isArray(mediaValue)){
        mediaValue = mediaValue.map(id => typeof id === 'string' && /^\d+$/.test(id) ? parseInt(id, 10) : id);
      }
      
      // Спробуємо через ACF API
      try {
        if(window.acf){
          const field = window.acf.getField($field);
          if(field){
            field.val(mediaValue);
            
            // Для медіа полів треба додаткове оновлення
            setTimeout(() => {
              field.render();
              field.trigger('change');
              
              // Додатково тригеримо на елементі
              $field.trigger('change');
              
              // КРИТИЧНО: Знаходимо правильні hidden inputs для ACF
              const fieldName = field.get('name');
              const fieldKey = item.fieldKey || field.get('key');
              
              // 1) Знаходимо input з value (ID зображення)
              // Для nested полів name закінчується на field key, а не field name!
              const $valueInput = $field.find(`input[type="hidden"]`).filter(function(){
                const inputName = $(this).attr('name');
                return inputName && 
                       !inputName.startsWith('_') && 
                       (inputName.endsWith(fieldKey) || inputName.includes(`][${fieldKey}]`));
              }).first();
              
              if($valueInput.length) {
                $valueInput.val(mediaValue);
                $valueInput.attr('value', mediaValue); // КРИТИЧНО: встановлюємо атрибут
                $valueInput.trigger('change');
              } else {
              }
              
              // 2) Знаходимо або створюємо input з field key
              if(fieldKey) {
                // Шукаємо input з name що закінчується на _fieldKey
                let $keyInput = $field.find(`input[type="hidden"]`).filter(function(){
                  const inputName = $(this).attr('name');
                  return inputName && inputName.endsWith(`_${fieldKey}`);
                }).first();
                
                // Якщо немає - шукаємо в батьківському контейнері
                if($keyInput.length === 0) {
                  const $copyPasteToolsForAcfRow = $field.closest('.acf-row, .acf-fields, form');
                  $keyInput = $copyPasteToolsForAcfRow.find(`input[type="hidden"]`).filter(function(){
                    const inputName = $(this).attr('name');
                    return inputName && inputName.endsWith(`_${fieldKey}`);
                  }).first();
                }
                
                // Якщо все ще немає - створюємо
                if($keyInput.length === 0) {
                  $keyInput = $('<input>').attr({
                    type: 'hidden',
                    name: `_${fieldKey}`,
                    value: fieldKey
                  });
                  $field.append($keyInput);
                } else {
                  $keyInput.val(fieldKey);
                  $keyInput.attr('value', fieldKey); // КРИТИЧНО: встановлюємо атрибут
                }
              }
            }, 100);
            
            applied = true;
          }
        }
      } catch(e){
      }
      
      // Fallback до DOM (для медіа полів це складно, але спробуємо)
      if(!applied){
        // Для image - встановлюємо src
        if(type === 'image' && typeof item.value === 'string'){
          const $img = $field.find('img').first();
          if($img.length){
            $img.attr('src', item.value);
            $img.trigger('change');
          }
        }
        // Для gallery - це складно, пропускаємо DOM fallback
        // Для file - встановлюємо href
        else if(type === 'file' && typeof item.value === 'string'){
          const $link = $field.find('a').first();
          if($link.length){
            $link.attr('href', item.value);
            $link.trigger('change');
          }
        }
      }
      return;
    }

    if(item.children && (type === 'group' || type === 'repeater' || type === 'flexible_content')){
      
      if(type === 'repeater'){
        // Для repeater - додаємо рядки, потім вставляємо дані
        const $addButton = $field.find('.acf-button[data-event="add-row"]').first();
        const existingRows = $field.find('tbody tr.acf-row[data-id]').filter(function(){
          const rowId = $(this).attr('data-id');
          return rowId && rowId !== 'acfcloneindex';
        }).length;
        
        // Додаємо нові рядки, якщо потрібно
        const rowsToAdd = item.children.length - existingRows;
        if(rowsToAdd > 0 && $addButton.length){
          for(let i = 0; i < rowsToAdd; i++){
            $addButton.click();
          }
          
          // Чекаємо, поки ACF створить рядки
          setTimeout(() => {
            applyDataToRepeaterRows($field, item.children);
          }, 300);
        } else {
          // Рядки вже є, застосовуємо дані одразу
          applyDataToRepeaterRows($field, item.children);
        }
        
        // Функція для застосування даних до рядків
        function applyDataToRepeaterRows($field, children){
          const $allRows = $field.find('tbody tr.acf-row[data-id]').filter(function(){
            const rowId = $(this).attr('data-id');
            return rowId && rowId !== 'acfcloneindex';
          });
          
          children.forEach((rowData, rowIndex) => {
            const $row = $allRows.eq(rowIndex);
            
            if($row.length && rowData.fields){
              rowData.fields.forEach(fieldData => {
                // Знаходимо поле в рядку за data-name
                const $fieldCell = $row.find('td.acf-field[data-name="' + fieldData.name + '"]');
                if($fieldCell.length){
                  const fieldType = $fieldCell.data('type');
                  
                  // Для медіа, group та інших складних полів використовуємо рекурсивний виклик
                  if(fieldType === 'image' || fieldType === 'gallery' || fieldType === 'file' || fieldType === 'group' || fieldType === 'flexible_content'){
                    applyValueToField($fieldCell, fieldData);
                  } else {
                    // Для простих полів - застосовуємо значення напряму до input/textarea
                    const $input = $fieldCell.find('input, textarea, select').first();
                    if($input.length){
                      $input.val(fieldData.value);
                      $input.trigger('change');
                      $input.trigger('input');
                    }
                  }
                }
              });
            }
          });
        }
      } else if(type === 'group'){
        // Для group - застосовуємо до полів групи
        item.children.forEach(fieldData => {
          const $childField = $field.find('[data-name="' + fieldData.name + '"]');
          if($childField.length){
            applyValueToField($childField, fieldData);
          }
        });
      } else if(type === 'flexible_content'){
        // Для flexible_content - застосовуємо до лейаутів
        item.children.forEach(layoutData => {
          if(layoutData.layout && layoutData.fields){
            const $layout = $field.find('[data-layout="' + layoutData.layout + '"]');
            if($layout.length){
              layoutData.fields.forEach(fieldData => {
                const $childField = $layout.find('[data-name="' + fieldData.name + '"]');
                if($childField.length){
                  applyValueToField($childField, fieldData);
                }
              });
            }
          }
        });
      }
      return;
    }

    if(item.value === undefined) {
      return;
    }

    let applied = false;
    
    // 1. Спробуємо ACF API
    try {
      if(window.acf){
        const field = window.acf.getField($field);
        if(field){
          const existing = field.val();

          // Визначаємо вхідний елемент для валідації значення
          let $apiInput = $field.find('input, select, textarea').first();
          if(!$apiInput.length){
            $apiInput = $field.find('[type="text"], [type="email"], [type="url"], [type="number"], [type="tel"], textarea, select').first();
          }

          // Перевірка значення згідно типу інпуту
          const validation = validateForInput($apiInput, item.value);
          if(!validation.ok){
            // Якщо значення невалідне для цього інпуту — припиняємо без змін
            applied = true; // вважаємо обробленим, щоб не йти у DOM fallback з тим самим значенням
            return;
          }
          const safeValue = validation.value;
          
          // Додаємо без заміни, якщо це рядок
          if(typeof existing === 'string' && typeof safeValue === 'string'){
            if(existing && safeValue){ 
              field.val(existing + '\n' + safeValue); 
            } else if(safeValue){ 
              field.val(safeValue); 
            }
          } else {
            field.val(safeValue);
          }
          
          field.render();
          field.trigger('change');
          $field.trigger('acf/field/updated', [field]);
          applied = true;
        }
      }
    } catch(e){
      // Мовчки fallback до DOM
    }
    
    // 2. Fallback до DOM, якщо ACF API не спрацював
    if(!applied){
      
      // Прямий пошук input/textarea/select елементів
      let $input = $field.find('input, select, textarea').first();
      if(!$input.length) {
        $input = $field.find('[type="text"], [type="email"], [type="url"], [type="number"], [type="tel"], textarea, select').first();
      }
      if(!$input.length) {
        // Спробуємо знайти в дочірніх елементах
        $input = $field.find('.acf-input input, .acf-input textarea, .acf-input select').first();
      }
      
      if($input.length){
        const existing = $input.val();
        const validation = validateForInput($input, item.value);
        if(!validation.ok){
          return; // не вставляємо невалідні значення
        }
        const safeValue = validation.value;

        const fieldType = $input.attr('type') || $input.prop('tagName').toLowerCase();

        // Обробка select (single/multiple)
        if(($input.prop('tagName') || '').toLowerCase() === 'select'){
          if($input.prop('multiple') && Array.isArray(safeValue)){
            $input.val(safeValue);
          } else {
            $input.val(safeValue);
          }
        }
        // Обробка checkbox/radio
        else if(fieldType === 'checkbox' || fieldType === 'radio'){
          const $container = $field;
          if(Array.isArray(safeValue)){
            // Знімаємо попередні значення та відмічаємо дозволені
            $container.find('input[type="'+fieldType+'"]').prop('checked', false);
            safeValue.forEach(v => {
              const $opt = $container.find('input[type="'+fieldType+'"][value="'+String(v).replace(/"/g,'\\"')+'"]');
              if($opt.length){ $opt.prop('checked', true); }
            });
          } else {
            const $opt = $container.find('input[type="'+fieldType+'"][value="'+String(safeValue).replace(/"/g,'\\"')+'"]');
            if($opt.length){
              if(fieldType === 'radio'){
                $container.find('input[type="radio"]').prop('checked', false);
              }
              $opt.prop('checked', true);
            }
          }
        }
        // Текстові типи з додаванням
        else if(typeof existing === 'string' && typeof safeValue === 'string' && existing.trim() && safeValue.trim()){
          if(fieldType === 'textarea'){
            $input.val(existing + '\n' + safeValue);
          } else if(fieldType === 'text' || fieldType === 'email' || fieldType === 'url'){
            $input.val(existing + ' ' + safeValue);
          } else {
            $input.val(safeValue);
          }
        } else if(safeValue !== undefined && safeValue !== null && safeValue !== '') {
          $input.val(safeValue);
        }

        // Тригеримо події для оновлення
        $input.trigger('change');
        $input.trigger('input');
        $input.trigger('blur');
        $field.trigger('change');
      }
    }
  }

  async function pasteIntoBlock($metaBox){
    
    const bufferWrapper = await readClipboardBuffer();
    
    if(!bufferWrapper){
      alert(COPY_PASTE_TOOLS_FOR_ACF_SETTINGS.i18n.bufferEmpty);
      return;
    }

    const current = collectBlock($metaBox);
    
    // Встановлюємо режим копіювання для застосування
    collectBlock.options = { excludeMedia: bufferWrapper.mode === STORAGE_TYPE_PARTIAL };
    
    const check = validateStructure(current, bufferWrapper.payload);
    
    if(!check.ok){
      alert(COPY_PASTE_TOOLS_FOR_ACF_SETTINGS.i18n.cannotPaste + ' ' + check.reason);
      return;
    }

    if(!confirm(COPY_PASTE_TOOLS_FOR_ACF_SETTINGS.i18n.pasteConfirm)){
      return;
    }

    // застосування - використовуємо спільні поля з валідації
    const fieldsToProcess = check.commonFields ? check.commonFields : current.fields.map(f => f.name);
    
    fieldsToProcess.forEach((fieldName) => {
      
      const match = bufferWrapper.payload.fields.find(f=>f.name===fieldName);
      
      if(!match) {
        return;
      }
      
      // Різні варіанти селекторів для пошуку поля
      let $field = $metaBox.find('[data-name="'+fieldName+'"][data-type]');
      if(!$field.length) {
        $field = $metaBox.find('[data-name="'+fieldName+'"]');
      }
      if(!$field.length) {
        $field = $metaBox.find('*[data-name="'+fieldName+'"]');
      }
      
      
      if($field.length){
        applyValueToField($field.first(), match);
      } else {
      }
    });
    
    // Примусове оновлення всіх полів після вставки
    setTimeout(() => {
      $metaBox.find('[data-type][data-name]').each(function(){
        const $f = $(this);
        try {
          if(window.acf){
            const field = window.acf.getField($f);
            if(field){
              field.render();
              field.trigger('change');
            }
          }
        } catch(e){}
        // Також тригеримо на рівні DOM
        $f.find('input, select, textarea').trigger('change');
      });
    }, 100);
  }

  async function clearBlock($metaBox){
    if(!confirm('Очистити всі поля цього блоку?')) return;

    // Автоматично натискаємо "Видалити" в ACF tooltip
    const autoClickDelete = function() {
      // Шукаємо ACF tooltip з кнопкою підтвердження
      $('.acf-tooltip.-confirm a[data-event="confirm"]').click();
    };

    // Встановлюємо інтервал для автоматичного кліку
    const autoClickInterval = setInterval(autoClickDelete, 100);

    $metaBox.find('[data-type][data-name]').each(function(){
      const $field = $(this);
      const type = $field.data('type');
      
      // Для repeater - видаляємо всі рядки
      if(type === 'repeater'){
        const $rows = $field.find('tbody tr.acf-row[data-id]').filter(function(){
          const rowId = $(this).attr('data-id');
          return rowId && rowId !== 'acfcloneindex';
        });
        
        $rows.each(function(){
          const $row = $(this);
          const $removeButton = $row.find('.acf-icon.-minus[data-event="remove-row"]').first();
          if($removeButton.length){
            $removeButton.click();
          }
        });
        return;
      }
      
      // Для інших полів - очищаємо значення
      try{
        if(window.acf){
          const f = window.acf.getField($field);
          if(f){ f.val(null); f.render(); return; }
        }
      }catch(e){}
      $field.find('input, select, textarea').val('');
    });

    // Зупиняємо автоматичне натискання через 3 секунди
    setTimeout(() => {
      clearInterval(autoClickInterval);
    }, 3000);
  }

  async function updatePasteButtonState($paste){
    const hasBuffer = await hasValidBuffer();
    $paste.prop('disabled', !hasBuffer);
    $paste.toggleClass('disabled', !hasBuffer);
  }

  function injectButtons($metaBox){
    if($metaBox.data('acf-copy-paste-initialized')) return;
    $metaBox.data('acf-copy-paste-initialized', true);

    const $handle = $metaBox.find('.handle-actions, .hndle, .postbox-header, .acf-field-group-title').first();
    const $btns = $('<div class="cp-tools-for-acf-toolbar" />');

    const btn = (title, cls)=> $('<button type="button" class="button button-small '+cls+'" title="'+title+'" />');

    const $copyFull = btn(COPY_PASTE_TOOLS_FOR_ACF_SETTINGS.i18n.copyFull, 'cp-copy-full');
    const $copyPartial = btn(COPY_PASTE_TOOLS_FOR_ACF_SETTINGS.i18n.copyPartial, 'cp-copy-partial');
    const $paste = btn(COPY_PASTE_TOOLS_FOR_ACF_SETTINGS.i18n.paste, 'cp-paste');
    const $clear = btn(COPY_PASTE_TOOLS_FOR_ACF_SETTINGS.i18n.clear, 'cp-clear');

    $btns.append($copyFull, $copyPartial, $paste, $clear);

    // Оновлюємо стан кнопки вставки
    updatePasteButtonState($paste);

    // Іконки через CSS
    $handle.append($btns);

    $copyFull.on('click', async function(){
      collectBlock.options = { excludeMedia: false };
      const payload = collectBlock($metaBox);
      writeClipboardBuffer(payload, STORAGE_TYPE_FULL);
      alert(COPY_PASTE_TOOLS_FOR_ACF_SETTINGS.i18n.copiedFull);
      await updatePasteButtonState($paste);
    });

    $copyPartial.on('click', async function(){
      collectBlock.options = { excludeMedia: true };
      const payload = collectBlock($metaBox);
      writeClipboardBuffer(payload, STORAGE_TYPE_PARTIAL);
      alert(COPY_PASTE_TOOLS_FOR_ACF_SETTINGS.i18n.copiedPartial);
      await updatePasteButtonState($paste);
    });

    $paste.on('click', async function(){
      await pasteIntoBlock($metaBox);
    });

    $clear.on('click', function(){
      clearBlock($metaBox);
    });
  }

  async function updateAllPasteButtons(){
    const hasBuffer = await hasValidBuffer();
    $('.cp-tools-for-acf-toolbar .cp-paste').each(function(){
      const $paste = $(this);
      $paste.prop('disabled', !hasBuffer);
      $paste.toggleClass('disabled', !hasBuffer);
    });
  }

  function initAll(){
    $('.postbox.acf-postbox, .acf-postbox, .acf-field-group').each(function(){
      injectButtons($(this));
    });
    // Оновлюємо всі кнопки вставки після ініціалізації
    updateAllPasteButtons();
  }


  $(document).ready(function(){
    initAll();
    if(window.acf){
      window.acf.addAction('append', function($el){
        initAll();
        updateAllPasteButtons();
      });
    }
  });
})(jQuery);



