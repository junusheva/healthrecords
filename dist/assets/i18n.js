let language = 'ru';
try { language = localStorage.getItem('health-records-language') || 'ru'; } catch {}
if (!['ru','en'].includes(language)) language='ru';
export const getLanguage = () => language;
export const localized = (item,key) => language==='ru' && item[`${key}Ru`] ? item[`${key}Ru`] : item[key];

const RU = {
 'Tasks':'Задачи','New task':'Новая задача',
 'Finances':'Финансы','Add transaction':'Добавить операцию',
 'Expenses':'Расходы','Add expense':'Добавить расход',
 'Vaccination calendar':'Календарь прививок','Replacement reminders':'Замена щётки и мочалки',
 'Your records are saved in Cloudflare R2.':'Твои записи сохраняются в Cloudflare R2.',
 'Imports, notes, indicators, and original files are available on your other devices after signing in. A downloaded JSON backup contains records and links to your private originals.':'Импортированные записи, заметки, показатели и оригиналы доступны на других устройствах после входа. Скачиваемая резервная копия JSON содержит записи и ссылки на закрытые оригиналы.',
 'Loading your records from Cloudflare…':'Загружаю записи из Cloudflare…','Records loaded from Cloudflare':'Записи загружены из Cloudflare','Saving to Cloudflare…':'Сохраняю в Cloudflare…','Saved in Cloudflare R2':'Сохранено в Cloudflare R2','Changes have not been saved':'Изменения пока не сохранены',
 'Local preview. Open the published website to save to Cloudflare.':'Локальный просмотр. Для сохранения в Cloudflare открой опубликованный сайт.',
 'Upload a screenshot or paste text. Review the extracted results, visits, and prescriptions.':'Загрузи скриншот или вставь текст. Проверь найденные результаты, визиты и назначения.',
 'Extracted medical information':'Сведения из документа','Symptoms and findings':'Жалобы и результаты','Diagnosis in the source':'Диагноз в источнике','Historical prescriptions':'Исторические назначения','Completed procedures':'Выполненные процедуры','Clinician’s recommendations':'Рекомендации врача','Needs checking':'Требует проверки','Dated prescription records':'Назначения по датам',
 'Added to your private Cloudflare archive. Original text and files are preserved.':'Добавлено в твой закрытый архив в Cloudflare. Исходный текст и файлы сохранены.',
 'Change password':'Сменить пароль','Sign out on all devices':'Выйти на всех устройствах',
 'Add a new record':'Добавить новую запись','Source record':'Источник','My additions':'Мои записи','New treatment records':'Новые записи о лечении','Added in this browser. The original text and images are preserved.':'Добавлено в этом браузере. Исходный текст и изображения сохранены.','Added from a reviewed record.':'Добавлено из проверенной записи.',
 'Check frequency':'Частота проверок','Your setting':'Моя настройка','WHO default':'По умолчанию из рекомендаций ВОЗ','No fixed WHO interval found':'Единый срок ВОЗ не найден','WHO does not specify a universal interval here.':'Единого срока в проверенных рекомендациях ВОЗ нет','Save frequency':'Сохранить частоту','Restore WHO default':'Вернуть значение ВОЗ','WHO default restored.':'Значение по умолчанию восстановлено.','Frequency saved.':'Частота сохранена.','Choose a valid indicator or visit type.':'Выбери показатель или вид визита.','Frequency must be text up to 200 characters.':'Укажи частоту текстом до 200 символов.','Invalid frequency settings in the backup.':'Некорректные настройки частоты в резервной копии.',
 'Date unavailable':'Дата не указана','Undated records':'Записи без даты','Details & source':'Подробнее и источник','No readable measurement data.':'Нет читаемых измерений.','Invalid tracking data in the backup.':'Некорректные данные показателей в резервной копии.',
 'In Telegram Desktop, open the channel and choose Export chat history from its menu.':'В Telegram Desktop открой канал и выбери в его меню «Экспорт истории чата».',
 'Choose JSON if available. HTML exports are also supported.':'Выбери JSON, если он доступен. Экспорты HTML тоже поддерживаются.',
 'Import result.json, or choose all messages.html pages from the exported folder.':'Импортируй result.json или выбери все страницы messages.html из экспортированной папки.',
 'If your Telegram app has no export option, use the cross-platform Telegram Desktop app. The native macOS app may not offer exports.':'Если в твоём приложении нет экспорта, используй Telegram Desktop. В нативном приложении Telegram для macOS этой функции может не быть.',
 'It isn’t uploaded by this page. Download a backup to keep your notes or move them to another device. Attachments are listed; their files are not included in JSON or HTML imports.':'Добавленные здесь данные не загружаются на сервер. Скачивай резервную копию, чтобы сохранить пометки и перенести их на другое устройство. При импорте HTML или JSON сохраняются ссылки на вложения; сами новые файлы таким способом не добавляются.',
 'Health':'Здоровье','Records':'Айжан','Skip to content':'К содержимому','Health Records home':'Главная страница архива','Library navigation':'Навигация по архиву','PERSONAL LIBRARY':'ЛИЧНЫЙ АРХИВ',
 'Overview':'Обзор','At a glance':'Главное','All records':'Все записи','Care areas':'Направления','Topics':'Темы','Timeline':'Хронология','Documents':'Документы','Treatment history':'История лечения','Saved':'Избранное','Saved for later':'Избранное','Health indicators':'Показатели','Visits & screenings':'Визиты и обследования',
 'BROWSE TOPICS':'НАПРАВЛЕНИЯ','Telegram archive':'Архив Telegram','Waiting for an export':'Ожидается экспорт','Download backup':'Скачать резервную копию','Import & help':'Импорт и справка','Aijan’s space':'Пространство Айжан','Personal knowledge library':'Личная база знаний','My space':'Мой архив','Personal archive':'Личный архив','Import records':'Импорт записей','Language':'Язык',
 'AIJAN’S PERSONAL HEALTH ARCHIVE':'ЛИЧНЫЙ АРХИВ ЗДОРОВЬЯ АЙЖАН','Your health history.':'История здоровья.','A clearer picture.':'Всё на своих местах.','Appointments, test results, and the notes between them.':'Приёмы, результаты анализов и заметки между ними.','Connected to the original documents, in one place.':'С оригиналами документов — в одном месте.','Explore your records':'Открыть записи',
 'Library overview':'Обзор архива','Records collected':'Записи в архиве','Your channel, in one place':'Весь канал в одном месте','Original attachments':'Исходные вложения','Reports, scans, and prescriptions':'Заключения, сканы и рецепты','Care areas connected':'Направления здоровья','Find the history behind each topic':'История по каждому направлению',
 'CONNECTED TO YOUR ORIGINAL RECORDS':'СО ССЫЛКАМИ НА ИСХОДНЫЕ ЗАПИСИ','FIND THE CONNECTIONS':'СВЯЗИ МЕЖДУ ЗАПИСЯМИ','THROUGH THE YEARS':'ИСТОРИЯ ПО ДАТАМ','KEEP IT CLOSE':'ЧТОБЫ БЫЛО ПОД РУКОЙ','DATED MENTIONS, IN CONTEXT':'НАЗНАЧЕНИЯ В КОНТЕКСТЕ ДАТ','YOUR COLLECTION':'ТВОЯ КОЛЛЕКЦИЯ',
 'Search all records':'Поиск по всем записям','Search your notes, documents, and topics…':'Поиск по заметкам, документам и темам…','Search report text, document titles, and topics…':'Поиск по тексту анализов, названиям и темам…','Search medication names and history…':'Поиск по препаратам и истории приёма…','Search your notes, links, and topics…':'Поиск по заметкам, ссылкам и темам…','Sort records':'Сортировка записей','Newest first':'Сначала новые','Oldest first':'Сначала старые','Title A–Z':'По названию','All topics':'Все направления','Grid view':'Плитки','List view':'Список',
 'A connected view of the history you’ve recorded. Open any source number to read the full original note.':'Связанная история твоих записей. Нажми на номер источника, чтобы прочитать исходную заметку целиком.','Your latest detailed notes':'Последние подробные записи','Explore this care area':'Открыть направление','FROM THE ORIGINAL LABORATORY REPORTS':'ИЗ ОРИГИНАЛОВ ЛАБОРАТОРНЫХ АНАЛИЗОВ','Results, over time':'Результаты по датам','Dates below are sample dates. Values, units, and reference intervals are preserved from each report. No treatment changes are inferred from them.':'Ниже указаны даты взятия материала. Значения, единицы и референсы сохранены из каждого бланка. Изменения лечения на их основе не предполагаются.','Ferritin':'Ферритин','TSH / ТТГ':'ТТГ','Values and units as printed in the reports.':'Значения и единицы указаны как в бланках.','Units and reference intervals differ between the laboratories.':'Единицы и референсы отличаются у разных лабораторий.','Sample date':'Дата анализа','Result':'Результат','Reference interval':'Референс лаборатории','Source':'Источник','Test':'Показатель','Free T3 / Т3 свободный':'Т3 свободный','Free T4 / Т4 свободный':'Т4 свободный','Iron / Железо':'Железо','Hemoglobin / Гемоглобин':'Гемоглобин','Every original stays connected.':'Все оригиналы на месте.',
 'Your original archive has been organized by care area. New imports use editable topic suggestions.':'Исходный архив сгруппирован по направлениям. Для новых импортов предлагаются темы, которые можно изменить.','THE HISTORY IN CONTEXT':'ИСТОРИЯ В КОНТЕКСТЕ','Dates stated in notes or documents are used when available. Otherwise, the Telegram posting date is shown.':'Где возможно, указана дата из заметки или документа. Для остальных записей показана дата публикации в Telegram.','Keep the useful things close.':'Сохрани полезное рядом.','Use the bookmark on any record to find it here later.':'Нажми на закладку у записи — она появится здесь.','No records match just yet.':'Подходящих записей пока нет.','Try a different search, or clear your topic filter.':'Попробуй другой запрос или сбрось фильтр направления.','Browse all records':'Открыть все записи','Show more documents':'Показать ещё документы','No documents match this search.':'По этому запросу документы не найдены.','Search includes original message text, document titles, and text extracted from PDFs. Image scans can be opened in their original form.':'Поиск учитывает текст сообщений, названия документов и извлечённый текст PDF. Сканы можно открыть в исходном виде.',
 'This is a history of what the records mention. Entries distinguish taking a medicine, a clinician’s plan, and documented discontinuation. They do not establish a current medication list.':'Здесь собрана история упоминаний препаратов. Отдельно отмечены приём, план врача и зафиксированная отмена. Это не подтверждённый список препаратов на сегодня.','Original consultation document.':'Исходный документ консультации.','Original test report. Open the record to view the document.':'Исходный результат исследования. Открой запись, чтобы посмотреть документ.','Original receipt preserved with the source entry.':'Исходный чек сохранён вместе с записью.','Historical prescription. Read the original for its full wording.':'Историческое назначение. Полная формулировка — в оригинале.','The original plan is attached to this record.':'К записи приложен исходный план.','The original document is attached to this record.':'К записи приложен исходный документ.',
 'ORIGINAL RECORD':'ИСХОДНАЯ ЗАПИСЬ','Save record':'В избранное','Unsave record':'Убрать из избранного','Close record':'Закрыть запись','This message contains an attachment.':'В сообщении сохранено вложение.','Open original Telegram message':'Открыть исходное сообщение в Telegram','Connected records':'Связанные записи','Open original document':'Открыть оригинал документа','Open password-protected original':'Открыть оригинал с паролем','Download original':'Скачать оригинал','Read extracted PDF text':'Прочитать извлечённый текст PDF','Attachment reference only. The file was not included in this browser import.':'Сохранена только ссылка на вложение. Сам файл не был включён в этот импорт.','Make it yours':'Твои пометки','Title':'Название','Topic':'Направление','Your notes':'Твои заметки','What would you like to remember?':'Что хочется запомнить?','Save changes':'Сохранить изменения','Changes saved in this browser.':'Изменения сохранены в этом браузере.','Could not save changes.':'Не удалось сохранить изменения.',
 'Gynecology & pelvic health':'Гинекология и тазовое дно','Urinary health':'Мочевыделительная система','Neurology & neck':'Неврология и шея','Skin & dermatology':'Кожа и дерматология','Dental care':'Стоматология','Tests & results':'Анализы и результаты','Other care':'Другие обращения','Treatment & medication':'Препараты и добавки','Mental wellbeing':'Психическое здоровье','Everyday health':'Повседневное здоровье','Reading & resources':'Материалы и ссылки','Unsorted':'Без направления',
 'Consultations, pelvic rehabilitation, cycle notes, and screening.':'Консультации, реабилитация тазового дна, цикл и скрининг.','Urinary symptoms, appointments, and related treatments.':'Мочевые симптомы, обращения и связанные назначения.','Neck imaging, neurological consultations, and rehabilitation.':'Исследования шеи, консультации невролога и реабилитация.','Skin consultations, mole checks, and original prescriptions.':'Консультации по коже, осмотры родинок и назначения.','Dental treatment plans and wisdom-tooth extraction notes.':'Планы лечения зубов и записи об удалении зубов мудрости.','Investigations, lab work, and what the results say.':'Исследования, лабораторные анализы и их результаты.','ENT, parasitology, and other consultations.':'ЛОР, паразитолог и другие консультации.','Prescriptions, treatments, and vaccination notes.':'Назначения, препараты и записи о лечении.','Notes on mood, sleep, and mental health.':'Настроение, сон и психическое здоровье.','Movement, nutrition, and everyday observations.':'Движение, питание и повседневные наблюдения.','Articles, research, and things to come back to.':'Статьи, исследования и полезные ссылки.','Records ready for a closer look.':'Записи, которым пока не назначено направление.',
 'A little space for a clearer mind.':'Место, где история становится понятнее.','About this library':'Об архиве','FROM CHANNEL TO COLLECTION':'ИЗ КАНАЛА В АРХИВ','Give your notes a home.':'Собери записи в одном месте.','Import a Telegram export to turn your channel into a searchable library. Original messages stay intact.':'Импортируй экспорт Telegram, чтобы добавить записи в архив с поиском. Исходные сообщения сохраняются.','Drop your export here':'Перетащи экспорт сюда','Telegram JSON, HTML, or a library backup':'JSON или HTML из Telegram либо резервная копия архива','Choose files':'Выбрать файлы','Close import':'Закрыть импорт','How to export a Telegram channel':'Как экспортировать Telegram-канал','Telegram Desktop':'Telegram Desktop','Export chat history':'Экспорт истории чата','Machine-readable JSON':'Машиночитаемый JSON','Your import stays in this browser.':'Добавленные данные сохраняются в этом браузере.','Backup downloaded. Keep it somewhere safe.':'Резервная копия скачана. Сохрани её в надёжном месте.',
 'TRACK YOUR RESULTS':'ДИНАМИКА ПОКАЗАТЕЛЕЙ','LAST VISITS, IN CONTEXT':'ВИЗИТЫ И ОБСЛЕДОВАНИЯ ПО ДАТАМ','Add a result':'Добавить результат','Add a visit':'Добавить визит','Choose an indicator':'Выбери показатель','Indicator':'Показатель','Value':'Значение','Unit':'Единица измерения','Lower reference value':'Нижняя граница референса','Upper reference value':'Верхняя граница референса','Optional':'Необязательно','Comment or laboratory':'Комментарий или лаборатория','Save result':'Сохранить результат','Save visit':'Сохранить визит','Cancel':'Отмена','Close':'Закрыть','Visit or examination':'Визит или обследование','Date':'Дата','Next date from your clinician’s plan':'Следующая дата из плана врача','Delete manual entry':'Удалить добавленную запись','Manual entry':'Добавлено вручную','No measurements yet.':'Измерений пока нет.','No visits recorded yet.':'Визитов пока нет.','Only one result is available. Add another result to see a trend.':'Пока есть один результат. Добавь следующий, чтобы увидеть динамику.','Chart units':'Единицы на графике','Original units and reference intervals are preserved in the table.':'Исходные единицы и референсы сохранены в таблице.','History of measurements':'История измерений','Latest recorded result':'Последний результат в архиве','Last recorded date':'Последняя записанная дата','Time since this record':'С этой записи прошло','WHO frequency':'Частота по ВОЗ','Recorded clinician’s plan':'План врача из записи','Your saved plan':'Твой сохранённый план','No individual next date is recorded.':'Индивидуальная дата следующего контроля не записана.','Read the WHO source':'Открыть источник ВОЗ','Source context, not a test-specific interval':'Общий источник о скрининге; интервал для этого пункта не установлен','Guidance checked':'Рекомендации проверены','Recent history':'Последние записи','Recorded visits':'Записанные визиты','Result saved.':'Результат сохранён.','Visit saved.':'Визит сохранён.','Manual entry removed.':'Добавленная запись удалена.','Choose a health indicator.':'Выбери показатель здоровья.','Enter a non-negative numeric result.':'Введи числовой результат не меньше нуля.','Choose a supported unit for this indicator.':'Выбери подходящую единицу измерения.','Enter a valid sample date that is not in the future.':'Укажи корректную дату анализа не позже сегодняшней.','Check the lower and upper reference values.':'Проверь нижнюю и верхнюю границы референса.','Choose a visit or examination type.':'Выбери вид визита или обследования.','Enter a valid visit date that is not in the future.':'Укажи корректную дату визита не позже сегодняшней.','The planned next date must not be before this visit.':'Следующая плановая дата не должна быть раньше этого визита.','Result entry':'Новый результат','Visit entry':'Новый визит','Laboratory reference range':'Референсный интервал лаборатории','Reference interval not provided':'Референс не указан','Below this laboratory’s reference interval':'Ниже референса этой лаборатории','Above this laboratory’s reference interval':'Выше референса этой лаборатории','Within this laboratory’s reference interval':'В пределах референса этой лаборатории','This is a recorded contact, not a confirmed in-person visit.':'Это записанный контакт; очный приём не подтверждён.','The report separately prints a pregnancy reference interval of 0.07–0.20%.':'В бланке отдельно указан референс для беременности: 0,07–0,20%.',
 'Measurements are taken from original laboratory reports. Add new results to extend the history.':'Значения взяты из исходных лабораторных бланков. Новые результаты можно добавлять в историю.','Reference intervals come from each laboratory. The chart connects observations and does not determine a treatment plan.':'Референсы взяты у каждой лаборатории. График показывает измерения и не определяет схему лечения.','These are the latest documented dates in this archive. A later visit may simply be missing from the records.':'Это последние подтверждённые даты в архиве. Более поздний визит может быть просто не записан.','General screening intervals depend on age, test result, and risk group. A clinician’s individual plan is shown separately.':'Общие интервалы скрининга зависят от возраста, результата и группы риска. Индивидуальный план врача показан отдельно.','Next date':'Следующая дата','Latest test':'Последний анализ','Track your health indicators':'Следить за показателями','See visits and screenings':'Посмотреть визиты и обследования'
};

Object.assign(RU,{'Trash':'Корзина','Record not found.':'Запись не найдена.','Restore this record before editing.':'Сначала восстанови запись из корзины.','Enter a title.':'Укажи название.','Choose a topic.':'Выбери направление.','Choose a record type.':'Выбери тип записи.','Enter a valid date.':'Укажи корректную дату.','Use up to 60 entries per field, one per line.':'Не больше 60 пунктов в каждом поле, каждый с новой строки.','Title is too long.':'Название слишком длинное.','Record text is too long.':'Текст записи слишком длинный.','Notes is too long.':'Заметка слишком длинная.','Clinical field is too long.':'Поле с данными осмотра слишком длинное.','Extracted medical information':'Извлечённые данные','Symptoms and findings':'Осмотр и симптомы','Diagnosis in the source':'Заключение в источнике','Historical prescriptions':'Назначенные препараты','Completed procedures':'Проведённые процедуры','Clinician’s recommendations':'Рекомендации специалиста','Needs checking':'Нужно уточнить'});

Object.assign(RU,{'1 record imported':'Импортировано записей: 1','Your records are in Trash.':'Твои записи в корзине.','Restore a record to return it to your archive.':'Восстанови запись, чтобы вернуть её в архив.','Open Trash':'Открыть корзину'});

Object.assign(RU,{'Open navigation':'Открыть меню','Please enable JavaScript to search and organize this library.':'Включи JavaScript, чтобы искать и упорядочивать записи.'});

Object.assign(RU,{
 'Home':'Главное','Record archive':'Записи','Settings':'Настройки','Filters':'Фильтры','Applied':'Применены','Main sections':'Основные разделы','Health sections':'Разделы здоровья','Record views':'Вид записей','Show records':'Показать','Search records':'Поиск записей','Close navigation':'Закрыть меню',
 'Visits':'Визиты','Vaccinations':'Прививки','Personal care':'Уход','Treatments':'Лечение','Add record':'Добавить запись','Add a new record':'Добавить запись','Add vaccination':'Добавить прививку','Add replacement':'Добавить замену','Recent records':'Последние записи','Care area context':'О направлении',
 'Archive summaries and laboratory panels':'Сводки и исходные анализы','Guidance & source':'Рекомендация и источник','Not set':'Не задана','Not recorded':'Не записана','Next planned date':'Следующая дата','Latest dates recorded in your archive.':'Последние даты, сохранённые в архиве.','About the recommendations':'О рекомендациях'
});

export function translateUI(text) {
 if(language!=='ru')return text;
 const value=String(text), trimmed=value.trim();
 let translated=RU[trimmed];
 if(translated===undefined){
  const patterns=[
   [/^Chart units: (.*)\.$/,m=>`Единицы на графике: ${m[1]}.`],
   [/^(\d+) record$/,m=>`Записей: ${m[1]}`],
   [/^(\d[\d,]*) records in (.*?)( found)?$/,m=>`Записей: ${m[1]} · ${RU[m[2]]||m[2]}`],
   [/^All records (\d+)$/,m=>`Все записи ${m[1]}`],
   [/^Saved (\d+)$/,m=>`Избранное ${m[1]}`],
   [/^(\d[\d,]*) records imported$/,m=>`Импортировано записей: ${m[1]}`],
   [/^(\d[\d,]*) records$/,m=>`Записей: ${m[1]}`],
   [/^(\d[\d,]*) records found$/,m=>`Найдено записей: ${m[1]}`],
   [/^(\d+) medication and supplement histories$/,m=>`Историй препаратов и добавок: ${m[1]}`],
   [/^Read source (\d+): (.*)$/s,m=>`Открыть источник ${m[1]}: ${m[2]}`],
   [/^Save: (.*)$/s,m=>`В избранное: ${m[1]}`],[/^Unsave: (.*)$/s,m=>`Убрать из избранного: ${m[1]}`],
   [/^Posted (.*)$/s,m=>`Опубликовано ${m[1]}`],
   [/^Archive snapshot · (.*)$/s,m=>`Снимок архива · ${m[1]}`],
   [/^Original note #(\d+) · posted (.*)$/s,m=>`Исходная запись №${m[1]} · опубликована ${m[2]}`],
   [/^(\d+) document references · includes the PDF extracted from the original ZIP$/,m=>`Вложений: ${m[1]}, включая PDF из исходного ZIP`],
   [/^(\d+) image originals, (\d+) original PDFs, and one ZIP with an additional PDF\. Text from (\d+) PDFs is searchable\. Scanned images are available to view; their handwriting has not been automatically transcribed\.$/,m=>`${m[1]} исходных изображений, ${m[2]} PDF и один ZIP с дополнительным PDF. По тексту ${m[3]} PDF работает поиск. Сканы доступны для просмотра; рукописный текст автоматически не расшифрован.`],
   [/^Original Telegram message #(\d+) · (.*?) · posted (.*?)\. (.*)$/s,m=>`Исходное сообщение Telegram №${m[1]} · ${m[2]} · опубликовано ${m[3]}. ${RU[m[4]]||m[4]}`],
   [/^Preview: (.*)$/s,m=>`Предпросмотр: ${m[1]}`],
   [/^Show more \((\d+) remaining\)$/,m=>`Показать ещё (осталось ${m[1]})`],
   [/^(PDF|JPG|JPEG|PNG|ZIP) · (Text searchable|Original document)( · password protected)?$/,m=>`${m[1]} · ${m[2]==='Text searchable'?'Поиск по тексту':'Исходный документ'}${m[3]?' · с паролем':''}`],
   [/^(\d+) measurements$/,m=>`Измерений: ${m[1]}`],[/^(\d+) days ago$/,m=>`${m[1]} дн. назад`]
  ];
  for(const [pattern,replace] of patterns){const match=trimmed.match(pattern);if(match){translated=replace(match);break;}}
 }
 if(translated===undefined)return value;
 return value.replace(trimmed,translated);
}

export function configureLanguage(snapshot,onChange) {
 Object.assign(RU,snapshot.translationsRu||{});
 const texts=new WeakMap(), attributes=new WeakMap();
 const root=document.body;
 const excluded=node=>node.parentElement?.closest('script,style,.record-body,[data-no-translate]');
 const apply=()=>{
  document.documentElement.lang=language;
  document.title=language==='ru'?'Здоровье Айжан · Личный медицинский архив':'Aijan’s Health Records · Personal medical archive';
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  let node;
  while((node=walker.nextNode())){
   if(excluded(node)||!node.nodeValue?.trim())continue;
   const previous=texts.get(node),current=node.nodeValue;
   const original=previous?(current===previous.last?previous.original:current):(node.parentElement?.getAttribute('data-i18n')||current);
   const translated=translateUI(original);
   texts.set(node,{original,last:translated});
   if(current!==translated)node.nodeValue=translated;
  }
  root.querySelectorAll('[aria-label],[placeholder],[title]').forEach(element=>{
   if(element.closest('.record-body,[data-no-translate]'))return;
   const previous=attributes.get(element)||{};
   for(const name of ['aria-label','placeholder','title']){
    const current=element.getAttribute(name);if(current===null)continue;
    const known=previous[name],original=known?(current===known.last?known.original:current):(element.getAttribute('data-i18n-'+name)||current);
    const translated=translateUI(original);previous[name]={original,last:translated};
    if(current!==translated)element.setAttribute(name,translated);
   }
   attributes.set(element,previous);
  });
  const select=document.getElementById('language-select');if(select)select.value=language;
 };
 const observe=()=>observer.observe(root,{childList:true,subtree:true,characterData:true});
 const observer=new MutationObserver(()=>{observer.disconnect();apply();observe();});
 document.getElementById('language-select')?.addEventListener('change',event=>{
  language=event.target.value==='en'?'en':'ru';
  try{localStorage.setItem('health-records-language',language);}catch{}
  onChange();observer.disconnect();apply();observe();
 });
 apply();observe();
 return {apply,register:translations=>Object.assign(RU,translations||{})};
}
