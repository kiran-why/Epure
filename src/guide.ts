
import {lang,tr} from './language.ts'
import {escapeHTML} from './output.ts'

// The help text is paired by topic, so a walkthrough can be tested in both languages.
type Topic={tab:string,title:string,steps:string[],tip:string}
const titles=['Старт','Ввод данных','Эскиз в XYZ','Оси и точки','Развёртка','Фото и 3D','Печать','Файлы','Титульный лист','Сечение','По видам','Обводка фото','Правка точек','Пазы и вырезы',"Размеры деталей"]
export const guideCount=titles.length
const tabs=['Start','Data entry','Sketch in XYZ','Axes and points','Development','Photo and 3D','Printing','Files','Title page','Section','From views','Trace photo','Edit points','Recesses','Part dimensions']
function topic(index:number):Topic{
  const en=lang==='en'
  const page=(ru:string[],eng:string[]):Topic=>{
    const [title,tip,...steps]=en?eng:ru
    return {title,steps,tip,tab:(en?tabs:titles)[index]}
  }
  return [
    ()=>page([
      "С чего начать","Нажмите на Epure вверху слева, чтобы вернуться к списку. Каждый лист сохраняется отдельно.",
      "Выберите номер раздатки. В первом альбоме находятся построения, во втором — детали. Эпюр и изометрия используют одни координаты и сохраняются отдельными листами.",
      "Есть свои размеры? Во вкладке «Свои параметры» выберите задачу по форме тела. Для рисунка мышью нажмите «С нуля».",
      "Введите размеры в «Параметрах». Сверьте виды в «Чертеже». В «Ходе решения» выберите первый шаг и пройдите построение стрелками.",
      "Откройте «Лист», выберите бумагу и сохраните PDF. Для обводки карандашом есть отдельный режим."
    ],[
      "Choose a starting point","Select Epure at the top left to return to the list. Each sheet is saved separately.",
      "Choose a number from the handouts. Album 1 contains constructions, album 2 contains parts. The orthographic and isometric sheets share coordinates.",
      "Have your own sizes? In Your dimensions choose the type of object. To draw with the mouse, choose Start fresh.",
      "Enter dimensions in Parameters. Check the views in Drawing. In Construction select the first step and use the arrows to advance.",
      "Open Sheet, choose a paper size and save the PDF. Use For tracing for a light pencil guide."
    ]),
    ()=>page([
      "Перенесите условие на чертёж","Поля со знаком ≈ требуют сверки с оригиналом. При ошибке виден последний правильный чертёж. Исправьте подсвеченное поле или нажмите «Отменить».",
      "В «Своих параметрах» выберите «По координатам». Для пирамиды нужны четыре вершины. Для линии выберите «Ломаная» и задайте число точек.",
      "Укажите миллиметры. Дробную часть отделяйте запятой или точкой. В поле со значением стрелки вверх и вниз меняют его на миллиметр, с Alt — на десятую.",
      "Для таблицы нажмите «Вставить таблицу». Вставьте блок из Excel. Можно записать каждую точку отдельной строкой или выбрать «Точка в столбце».",
      "Нажмите «Построить». Проверьте, что A, B, C и D не лежат в одной плоскости. В 3D поверните пирамиду мышью."
    ],[
      "Enter coordinates and dimensions","Check approximate sizes marked ≈ against the source. On error, the last valid drawing stays visible. Correct the field or use Undo.",
      "In Your dimensions, choose the coordinate tool. A pyramid needs four vertices. For a path select Polyline and set the point count.",
      "Use millimetres and a decimal comma or point. In a number field the arrow keys change one unit at a time, or one tenth with Alt.",
      "Select Paste table and paste a block from Excel. Put one point on each line or set the direction to one point per column.",
      "Select Build. Check that A, B, C and D do not lie in one plane. Drag in 3D to rotate the pyramid."
    ]),
    ()=>page([
      "Сфера со сквозным отверстием","Перетаскивайте центр или край. Чтобы изменить глубину без изменения исходного вида, потяните стрелку на соседнем виде. «Построения» показывает вспомогательные линии и точки.",
      "Сохраните нужную работу через Ctrl + S. Для пустой сетки нажмите «Сбросить». Выберите XY и первую кнопку «Сфера».",
      "Оставьте центр по Z на нуле. Введите радиус 40 и нажмите Enter. Можно также потянуть мышью от центра к краю и уточнить радиус в поле.",
      "Нажмите «Сквозной вырез», «Сверху» и «Круг». Введите радиус 12 и нажмите Enter. Если центр не задан, отверстие пройдёт через начало координат.",
      "Проверьте отверстие Ø24 сверху и две штриховые линии спереди. Откройте «3D» и передвиньте ползунок «Срез»."
    ],[
      "Sphere with a through hole","Drag the centre or the rim. To set the depth without changing the original view, drag the arrow in an adjacent view. Constructions shows the auxiliary lines and points.",
      "Keep your work with Ctrl + S. Use Reset for an empty grid. Choose XY and select the first button, Sphere.",
      "Keep Z at zero. Enter a radius of 40 and press Enter. You can also drag from the centre to the rim and refine the radius in the field.",
      "Choose Through cut, Top and Circle. Enter a radius of 12 and press Enter. Without an explicit centre the hole passes through the origin.",
      "Check for a Ø24 hole in plan and two dashed lines in front. Open 3D and move the cut slider."
    ]),
    ()=>page([
      "Как найти третью проекцию","Перемещайте точку на вкладке «Параметры» в режиме «Чертёж». Кнопка с четырьмя узлами показывает доступные точки. Shift при переносе повышает точность.",
      "На эпюре от O отсчитывайте X влево, Z вверх, Y вниз для плана и вправо для профиля. В эскизе направления те же. Яркой линией выделены оси выбранной плоскости.",
      "Возьмите точку A₁ на плане и проведите горизонталь вправо до наклонной линии под 45°. Из места встречи поднимите вертикаль.",
      "Из A₂ на виде спереди проведите горизонталь вправо. На пересечении получите A₃. Все три обозначения относятся к одной вершине.",
      "Индекс показывает плоскость. Если за одной точкой на виде спереди скрываются две, на плане и профиле различайте их штрихом. Например, на призме 2₂ даёт 2₁ и 2′₁. На сфере те же пары подписаны без индексов. Ctrl + Z отменяет перенос."
    ],[
      "Find the third projection","Edit points in Parameters and Drawing. The four-node button reveals draggable points. Hold Shift for fine adjustments.",
      "On the projection diagram, X runs left and Z up from O. Y runs down for the plan and right for the side view. The sketch uses the same directions. The active axes are brighter.",
      "From A₁ in the plan draw a horizontal line right to the 45° line. Draw a vertical line upward from their intersection.",
      "Extend a horizontal line to the right from A₂ in the front view. It meets the vertical at A₃. All three marks refer to the same vertex.",
      "Subscripts identify planes. When two points coincide in front, a prime distinguishes the pair in plan and profile. For example, 2₂ on the prism leads to 2₁ and 2′₁. The sphere uses numbers without indices. Ctrl + Z undoes the move."
    ]),

    ()=>page([
      "Развёртка по данным с листа","Расстояние до оси измеряйте вдоль линии основания от вершины угла. При смене направления наклона меняется сторона отсчёта.",
      "Выберите конус или цилиндр. Укажите диаметр, полную высоту, угол и расстояние до оси. Если дана высота среза на оси, выберите второй способ ввода.",
      "Выберите 12 делений и перенос «Хорда циркулем». Откройте «Ход решения» и найдите на плане первые две соседние точки.",
      "На плане возьмите циркулем расстояние от 1 до 2. Сделайте 12 засечек по дуге. Соедините метки с вершиной. С крайней образующей перенесите истинные длины.",
      "Обведите кривую через метки среза, пристройте основание и эллипс. Для точной длины развёртки без припусков выберите «По длине дуги»."
    ],[
      "Develop a truncated solid","Measure the distance from the angle vertex along the base to the axis. The side changes with the sign of the angle.",
      "Choose Cone or Cylinder. Enter the diameter, full height, angle and distance to the axis. Switch methods if you have the cut height instead.",
      "Select 12 divisions and the compass chord method. Open Construction and locate the first two adjacent points in the plan.",
      "Set your compass to the distance between 1 and 2 on the plan. Step this chord around the arc 12 times. Connect the marks to the apex and transfer true lengths.",
      "Trace the curve through the marks. Attach the base and the ellipse. For exact developed length without allowances, use the arc length method."
    ]),
    ()=>page([
      "Сверьте размеры с образцом","Снимок служит образцом. Размеры с него вносятся вручную. Перспектива и наклон бумаги влияют на точность. Свои фотографии хранятся до закрытия программы.",
      "В режиме «Фото» загрузите снимок своего задания. Колесо мыши приближает участок, перетаскивание сдвигает снимок. Кнопка 0 вписывает его в окно.",
      "Включите линейку. Нажмите на концы отрезка известной длины, выберите «Задать длину» и введите миллиметры. Следующая пара точек даст приближённую длину.",
      "В «Чертеже» линейка учитывает масштаб. В «Слоях» по очереди скройте линии связи, оси и подписи. Выбранные слои попадут в файл.",
      "В «3D» поверните тело мышью. Кнопки под окном возвращают стандартные виды. Для проверки вырезов сдвиньте «Срез». Каркас показывает рёбра за поверхностью."
    ],[
      "Check dimensions against a photo","Photos are references for manual entry. Perspective affects accuracy. Your own photos remain available until you close the app.",
      "In Photo, load an image of your assignment. Scroll to zoom, drag to pan and press 0 to fit.",
      "Turn on the ruler. Click the ends of a known length, choose Set length and enter millimetres. The next pair gives an approximate measurement.",
      "In Drawing the ruler accounts for scale. Toggle projectors, axes and labels in Layers. The current selection is used for export.",
      "Drag in 3D to rotate the part. Use the buttons below for standard views, the cut slider to inspect openings and the wireframe to see hidden edges."
    ]),
    ()=>page([
      "Распечатайте основу под карандаш","Если линии бледные, увеличьте насыщенность. Проверьте одну страницу перед печатью альбома. На чертеже в масштабе 1:1 отрезок 50 мм должен дать 50 мм на бумаге.",
      "Перейдите в «Лист». Выберите А4, А3 или А2 и сверьте масштаб под полями. Если построение не помещается, программа подберёт меньший масштаб.",
      "Выберите «Для обводки». Контур, рамка, размеры и линии связи станут серыми толщиной 0,12 мм. Ползунком настройте насыщенность. В режиме «Обычный лист» толщины снова различаются.",
      "В поле «Рамка» режим «По альбому» оставляет штамп первого альбома пустым и заполняет его для второго. Можно выбрать другой штамп, одну рамку или печать без неё. Линии связи и дополнительные построения отключаются отдельно.",
      "Нажмите «Печать» либо сохраните PDF. Печатайте на выбранном формате с масштабом 100% без подгонки и колонтитулов. Начните с тонких построений и обведите видимый контур последним."
    ],[
      "Print a pencil guide","Raise the ink density if the lines are too pale. Test one page before printing an album. At 1:1, a 50 mm line should measure 50 mm on paper.",
      "Go to Sheet. Choose A4, A3 or A2 and check the displayed scale. If the drawing is too large, a smaller scale is selected.",
      "Choose For tracing. Outlines, borders, dimensions and construction lines are grey and 0.12 mm wide. Adjust the density slider. Standard restores the different line weights.",
      "By album leaves the title block blank for Album 1 and fills it for Album 2. Select another block, a border only or no border. Use the separate checkboxes for projectors and auxiliary constructions.",
      "Select Print or save a PDF. Use matching paper at 100% without scaling, headers or footers. Start with light construction lines and trace visible outlines last."
    ]),
    ()=>page([
      "Сохраните и продолжите работу","Клавиши 1, 2, 3 и 4 открывают чертёж, 3D, фото и эскиз. F11 включает и выключает полный экран. F скрывает панели, Esc возвращает их. F1 открывает эту справку.",
      "Программа запоминает последний правильный чертёж каждого задания на этом устройстве. «Продолжить» на главном экране возвращает к последнему листу.",
      "Нажмите Ctrl + S для копии проекта в JSON. Ctrl + O откроет такой файл. Для двух решений одного задания сохраняйте отдельные копии с разными именами.",
      "Стрелка рядом с PDF открывает экспорт. SVG подходит для векторной графики, DXF — для САПР в миллиметрах, PNG — для картинки. STL доступен, если построено объёмное тело.",
      "Нажмите PDF у заголовка альбома, чтобы сохранить его целиком. В экспорт попадёт полное решение с выбранными слоями, даже если вы смотрите первый шаг."
    ],[
      "Save and resume","Use keys 1 to 4 for the drawing, 3D, photo and sketch. F11 toggles full screen. F hides the panels and Esc restores them. F1 opens this guide.",
      "The last valid drawing for each task stays on this device. Continue on the home page returns to your last sheet.",
      "Press Ctrl + S to save a JSON project. Ctrl + O opens a saved file. Keep separate files with different names for two solutions to the same task.",
      "The arrow beside PDF opens export. Use SVG for vector artwork, DXF for CAD in millimetres and PNG for images. STL is available for solid models.",
      "Select PDF beside an album heading to save the whole album. Export includes the complete solution and selected layers even when you are viewing the first step."
    ]),
    ()=>page([
      "Титульный лист альбома","Включите разлиновку для обводки. Она помогает выдержать высоту и наклон букв. Для чистового листа её можно отключить.",
      "На главном экране откройте «Титульный лист». Выберите альбом и проверьте название вуза и кафедры.",
      "Введите тему, группу, фамилии и год. Строки на листе обновятся сразу.",
      "Выберите размер шрифта и наклон. Длинные строки автоматически впишутся в рамку.",
      "Сохраните титульный лист отдельно или включите его в начало PDF нужного альбома."
    ],[
      "Album title page","Switch on ruling to trace letter height and slant. Turn it off for the final copy.",
      "Open Title page on the home screen. Select an album and check the university and department.",
      "Enter a subject, group, names and year. The page updates as you type.",
      "Choose a letter height and slope. Long lines fit inside the frame automatically.",
      "Save this page separately or add it as the first page in the corresponding album PDF."
    ]),
    ()=>page([
      "Сечение по двум точкам","Слева и справа считаются по ходу от точки 1 к точке 2. В режиме «Только сечение» деталь в 3D и файле STL сохраняется целиком.",
      "В «С нуля» постройте тело. Если нужны отверстия, добавьте их вычитанием.",
      "Нажмите «Сечение по двум точкам». Выберите вид для линии сечения. XY соответствует виду сверху, XZ спереди, YZ слева.",
      "Потяните мышью через деталь или введите две точки. Их соединяет след бесконечной плоскости, перпендикулярной выбранному виду.",
      "В «Чертеже» появятся проекции и фигура сечения А–А. Подвиньте точку для изменения угла. Для прямого конуса или цилиндра с одним поперечным срезом нажмите «Развёртка». «Три проекции» вернёт исходный лист."
    ],[
      "Section through two points","Left and right are relative to the direction from point 1 to point 2. Section only leaves the 3D and STL model intact.",
      "In Start fresh create a solid. Subtract any required holes.",
      "Select Two-point section. Choose XY for the top view, XZ for the front or YZ for the left.",
      "Drag across the object or enter two points. The line defines a plane perpendicular to this view and extends beyond the points.",
      "Drawing shows the projections and the true shape of section A–A. Move an endpoint to adjust the slope. For a right cone or cylinder with a single transverse cut select Development. Three views takes you back to the original sheet."
    ]),
    ()=>page([
      "Из двух видов в три","У одной пары силуэтов может быть несколько решений. В режиме «Общий объём» остаётся материал, попавший внутрь обоих контуров. Уточните форму третьим видом, вырезом или отдельным телом.",
      "В «С нуля» нажмите «По видам». Вверху слева выберите «Спереди XZ». Обведите границу без отверстий. Щелчок в другой области сразу начнёт рисунок на её плоскости. На общей оси точка останется в текущем виде.",
      "Поставьте первую точку плана внизу слева или бокового вида вверху справа. Пунктир показывает общие границы. По умолчанию общая ширина берётся с первого вида. Для точных координат выберите «Точно по вводу».",
      "Нажмите «Сквозной вырез» и выберите вид, на котором отверстие видно целиком. Нарисуйте его профиль. Для другого отверстия нажмите «Ещё один вырез».",
      "Нажмите «Три проекции». Проверьте невидимые кромки, парные точки и оси. Меняйте плотность обозначений в поле «Опорные точки». Координаты доступны в результатах расчёта."
    ],[
      "Three projections from two outlines","A pair of silhouettes can have multiple solutions. Common volume keeps material inside both outlines. Use a third view, cuts or separate solids to clarify the shape.",
      "In Start fresh select From views. Choose Front XZ in the upper left and trace the outline without holes. Click inside another view to draw there directly. A click on a shared axis stays in the active view.",
      "Draw the plan in the lower left or the side view in the upper right. Dashed lines show the shared limits. The first view sets the common width. Choose Exact input to keep the given coordinates.",
      "Choose Through cut and the view where the hole is seen in full. Draw its profile. Choose Another cut to add a hole.",
      "Select Three projections and check hidden edges, paired points and axes. Set the number of marks under Key points. The results list their coordinates."
    ]),
    ()=>page([
      "Обведите вид с фотографии","Фотография нужна только для обводки. Она остаётся в памяти окна. Сохраняются построения. Проверьте по размерам, не исказил ли снимок пропорции.",
      "В «С нуля» выберите рабочий вид и нажмите «Фото на сетку». Загрузите снимок задания и приблизьте нужный участок колесом.",
      "Щёлкните по концам известного отрезка и нажмите «На сетку». Укажите его длину в миллиметрах и координаты первой точки.",
      "Для повёрнутого снимка задайте горизонталь или вертикаль. Нажмите «Наложить на сетку» и «Обвести по фото». Выделите рамкой один замкнутый контур с небольшим полем, без текста.",
      "Сверьте форму и размеры. Нажмите «Перенести на сетку». Выберите «Второй вид» и «Обвести с того же фото». При ручной обводке удерживайте Shift для точности, Alt для сдвига подложки."
    ],[
      "Trace a photographed view","The photo stays in this window. Saved projects contain the drawing. Check the dimensions for perspective distortion.",
      "In Start fresh select a view and click Photo on grid. Load a photo and zoom in with the wheel.",
      "Click the two ends of a known segment and select To grid. Enter its length in millimetres and the coordinates of the first point.",
      "Use Horizontal or Vertical to level the image. Choose Apply to grid and Trace from photo. Select one closed silhouette with a small margin and leave out any text.",
      "Check the shape and dimensions. Choose Place on grid, then Second view and Trace from the same photo. For manual tracing hold Shift for precision or Alt to move the underlay."
    ]),
    ()=>page([
      "Точки на трёх видах","Номер с маленьким индексом показывает вид. Штрих различает пространственные точки. На одном луче могут лежать несколько точек, повторный щелчок выбирает следующую.",
      "Постройте тело. Кнопкой «Точки» рядом с «Три проекции» включите правку. В этом режиме можно работать сразу на всех трёх видах.",
      "Выберите «Ближняя», «Дальняя» или «Пара». Щёлкните по поверхности или кромке. У сквозной пустоты внутри нет материала, поэтому ставьте точки на её границе.",
      "Зажмите точку и потяните её. Две другие проекции идут за курсором. Shift отключает притяжение к кромкам. Размеры детали сохраняются.",
      "Удалите выбранную точку клавишей Delete. «Вернуть авто» снимает все ручные правки точек. Esc возвращает к контуру. На готовом чертеже сферы промежуточные точки скользят по стороне выреза."
    ],[
      "Points on three views","Subscripts identify views. A prime distinguishes points in space. Click repeatedly to cycle through points on the same line of sight.",
      "Construct a solid and click Points next to Three projections. In this mode all three views are available at once.",
      "Choose Near, Far or Pair. Click on a surface or an edge. A through hole has no material in its empty centre, so pick the rim.",
      "Drag a point. The other two views follow the cursor. Shift disables edge snapping. The solid keeps its dimensions.",
      "Delete removes the selected point. Reset points clears manual edits. Esc returns to contour editing. On the handout sphere intermediate points slide along the cut."
    ]),
    ()=>page([
      "Как оставить перемычку","Для проверки на призме выберите «3D» и сдвиньте «Срез». У встречных пазов в середине остаётся материал. Переключитесь на «Чертёж», чтобы проверить невидимые линии.",
      "Постройте заготовку по двум видам или выберите тело в разделе «Фигуры». Нажмите «Сквозной вырез» и название нужного вида.",
      "В поле «Тип выреза» оставьте «Насквозь» для отверстия. Для глухого паза выберите сторону и задайте глубину от наружного габарита.",
      "Для встречных пазов укажите «Два паза с перемычкой». Задайте ширину оставшейся между ними полосы. Она отсчитывается симметрично от середины детали.",
      "Нарисуйте профиль один раз. У призмы это может быть ломаная из верхнего угла через площадку до второго верхнего угла. Проверьте оба паза на виде слева."
    ],[
      "Leaving a central web","Use the 3D cut slider to inspect the bridge between the opposing notches. Open Drawing to check hidden edges.",
      "Build a blank from two views or use Shapes. Select Through cut and choose a view.",
      "For a through hole leave Cut type at Through. For a blind notch choose the side and measure depth from the outside of the part.",
      "For opposite recesses choose Opposed notches. Enter the width of the material between them. It is centred on the blank.",
      "Trace the profile once. On a prism start at an upper corner, pass along the shelf and end at the second upper corner. Check both notches in the left view."
    ]),
    ()=>page([
      "Как сверить размеры детали","Числа с фотографии приблизительны. Сверьте их с раздаткой в натуральную величину. Проверка размещения подписей не подтверждает исходные числа.",
      "В режиме «По чертежу» вводите значения между стрелками. Например, высоту под пазом от нижней точки до хорды. В режиме «По модели» тот же паз задаётся глубиной.",
      "На круглом сечении проведите линию диаметра через центр. Для радиуса нужна одна стрелка по направлению к центру дуги. Под диаметром группы отверстий подпишите их количество.",
      "Сверьте разрез с проекциями. Не дублируйте на листе половины диаметров, которыми настраивали циркуль. Звёздочка отмечает справочный размер.",
      "В разделе «Лист» прочитайте блок «Перед печатью». Если скрыты размеры или штриховка, восстановите слои. Проверьте масштаб, данные основной надписи и печатайте без подгонки."
    ],[
      "Check part dimensions","Photo measurements are approximate. Compare them with the original at full size. The label check cannot validate your measurements.",
      "Use From drawing for dimensions between arrowheads, such as the height from the bottom of a section to its chord. From model uses notch depth instead.",
      "Show a circular section diameter through the centre. For a radius, use one arrow along the radius of the arc. Add the hole count below the group diameter.",
      "Compare each section with the views. Do not repeat the half diameters used for compass settings. An asterisk marks a reference dimension.",
      "Check Before printing under Sheet. Restore dimensions and hatching if hidden. Check the scale, fill out the title block and print at actual size."
    ])
  ][index]()
}

function plate(n:number){
  const mini=[
    '<path d="M34 44L78 8L148 38L34 44L97 28L148 38M97 28L78 8M34 66L78 100L148 71L34 66L97 83L148 71M97 83L78 100M195 55H285M267 39L285 55L267 71"/><path stroke-dasharray="3 3" d="M34 44V66M78 8V100M148 38V71M97 28V83"/><path class="emphasis" d="M344 86L389 10L470 81L402 100ZM389 10L402 100"/><path class="emphasis" stroke-dasharray="5 4" d="M344 86L470 81"/>',
    '<path d="M33 22H128V87H33ZM33 44H128M33 65H128M67 22V87M98 22V87M176 55H275M258 40L275 55L258 70"/><path class="emphasis" d="M356 92L388 12L454 78L356 92L418 101L388 12M418 101L454 78"/>',
    '<circle cx="96" cy="56" r="43"/><circle class="emphasis" cx="96" cy="56" r="13"/><path stroke-dasharray="9 3 2 3" d="M39 56H153M96 2V110M387 2V110"/><path d="M200 55H278M262 39L278 55L262 71"/><path class="emphasis" d="M374 15H400A43 43 0 0 1 400 97H374A43 43 0 0 1 374 15Z"/><path stroke-dasharray="5 4" d="M374 15V97M400 15V97"/>',
    '<path d="M40 49H444M247 5V107M247 49L305 107M51 43L40 49L51 55M433 43L444 49L433 55M242 12L247 5L252 12M242 100L247 107L252 100"/><path class="emphasis" d="M130 21V91H289V21H130"/><g class="axisText"><text x="228" y="44">O</text><text x="37" y="76">X</text><text x="257" y="16">Z</text><text x="443" y="72">Y</text><text x="258" y="106">Y</text><text x="110" y="103">A₁</text><text x="100" y="18">A₂</text><text x="299" y="26">A₃</text></g>',
    '<path d="M55 97L111 9L167 97ZM218 55H266M250 39L266 55L250 71M397 4L322 59Q391 151 472 59ZM397 4V105M397 4L355 91M397 4L439 91"/><path class="emphasis" d="M81 57L130 37M362 30Q410 76 429 28"/>',
    '<path d="M58 93V29L90 10H178V93ZM295 82L369 33L450 72L383 105ZM295 82V45L370 5L450 40V72M295 45L383 72V105M383 72L450 40"/><path class="emphasis" d="M75 70H158M75 62V78M158 62V78M330 64L407 25V55L330 92Z"/>',
    '<g stroke-width="3"><path d="M43 89L95 16L177 81L43 89L121 45L177 81M121 45L95 16"/></g><path d="M235 54H273M259 41L273 54L259 68"/><path stroke-width=".8" opacity=".61" d="M331 89L383 16L465 81L331 89L409 45L465 81M409 45L383 16"/>',
    '',
    '<path d="M136 12L319 12M136 22H319M172 64H282M172 74H282M56 102H400M88 9L66 105M410 9L388 105"/><g class="axisText"><text x="166" y="51">'+tr('А Л Ь Б О М')+'</text></g>',
    '<path d="M45 13H143V100H45ZM45 70L143 35M32 75L53 67M135 38L157 30M201 54H277M261 39L277 54L261 69"/><path class="emphasis" d="M343 17H450V95H343Z"/><path d="M343 34L360 17M343 54L380 17M343 74L400 17M343 94L420 17M363 95L441 17M383 95L450 28M403 95L450 48M423 95L450 68M443 95L450 88"/>'
    ,'<path d="M40 8H128V62H40ZM40 83L84 66L128 83L84 100ZM175 55H264L246 43M264 55L246 67M300 8H388V62H300ZM300 83L344 66L388 83L344 100ZM410 8H470V62H410Z"/><path class="emphasis" d="M324 25H364V44H324Z"/><path stroke-dasharray="4 3" d="M324 44V90M364 44V90M410 25H470M410 44H470"/>'
    ,'<path d="M40 12H159V101H40ZM54 84L87 39L110 62L125 48L146 84ZM213 55H279L261 42M279 55L261 68M313 29H463M313 55H463M313 81H463M337 10V104M381 10V104M425 10V104"/><path class="emphasis" d="M337 81L381 29L425 81Z"/>'
    ,'<path d="M98 10V103M20 56H178M328 10V103M250 56H406" stroke-dasharray="8 3 2 3"/><circle cx="98" cy="56" r="44"/><circle cx="328" cy="56" r="44"/><path d="M81 39H368M257 39V85M129 24L215 24M202 13L215 24L202 35"/><g fill="currentColor"><circle cx="81" cy="39" r="3"/><circle cx="288" cy="39" r="3"/><circle cx="368" cy="39" r="3"/></g><g class="axisText"><text x="72" y="30">1₂</text><text x="290" y="30">1′₃</text><text x="350" y="30">1₃</text></g>'
    ,'<path d="M65 8H155V102H65ZM83 8V66H103L139 8M180 55H246M233 41L246 55L233 69"/><path class="emphasis" d="M293 102V51L329 8H359L395 51V102ZM293 51L307 66H329V8M359 8V66H381L395 51"/><path d="M344 4V108" stroke-dasharray="10 4 2 4"/>'
    ,'<g stroke-dasharray="9 3 2 3"><path d="M45 58H181M112 6V109M333 58H462M397 5V110"/></g><circle cx="112" cy="58" r="37"/><path class="emphasis" d="M25 11H65L151 97M86 32L73 25L79 19ZM138 84L151 91L145 97Z"/><path d="M352 100V51A29 29 0 0 1 381 22H449"/><path class="emphasis" d="M298 6H336L360.5 30.5L350 25L355 20ZM360.5 30.5L381 51"/><g class="axisText"><text x="39" y="34">⌀</text><text x="312" y="31">R</text></g>'
  ][n]
  return mini?`<svg class="tutorialPlate" viewBox="0 0 500 113" aria-hidden="true">${mini}</svg>`:''
}
export function guide(index=0){
  const page=topic(index),labels=lang==='en'?tabs:titles
  return `<div class="walkthrough">
    <nav>${labels.map((label,i)=>`<button data-a="topic-${i}" aria-pressed="${i===index}"><span>${String(i+1).padStart(2,'0')}</span>${label}</button>`).join('')}</nav>
    <article data-literal>
      <h3>${page.title}</h3>${plate(index)}
      <ol>${page.steps.map(step=>`<li>${escapeHTML(step)}</li>`).join('')}</ol>
      <p>${page.tip}</p>
    </article>
  </div>`
}
