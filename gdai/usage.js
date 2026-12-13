const number = new Intl.NumberFormat('de-DE',{maximumFractionDigits:2});
const date = new Intl.DateTimeFormat('de-DE',{day:'2-digit',month:'2-digit',timeZone:'UTC'});
const svgNS = 'http://www.w3.org/2000/svg';
const byId = id => document.getElementById(id);
const n = value => number.format(value);
const dayName = value => date.format(new Date(value+'T00:00:00Z'));

function element(tag, value) {
    const node = document.createElement(tag);
    if (value !== undefined) node.textContent = value;
    return node;
}

function table(labels, rows) {
    const result = element('table');
    const head = result.createTHead().insertRow();
    for (const label of labels) {
        const th = element('th',label);
        th.scope = 'col';
        head.append(th);
    }
    const body = result.createTBody();
    for (const values of rows) {
        const row = body.insertRow();
        for (const entry of values) row.insertCell().textContent = entry;
    }
    return result;
}

function svg(tag, attrs, value) {
    const node = document.createElementNS(svgNS, tag);
    for (const [k,v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (value !== undefined) node.textContent = value;
    return node;
}

function dailyChart(days) {
    const width = 720, height = 220, left = 43, top = 14, bottom = 181;
    const plotWidth = width-left-14;
    const plotHeight = bottom-top;
    const max = Math.max(0,...days.map(day => day.spent+day.estimate));
    const rounding = 10 ** Math.floor(Math.log10(max || 1));
    const ceiling = Math.ceil(max/rounding)*rounding || 1;
    const step = plotWidth/days.length;
    const barWidth = Math.max(2,Math.min(31,step*.68));
    const result = svg('svg',{viewBox:`0 0 ${width} ${height}`,role:'img','aria-label':'Gemeldete und geschätzte Credits pro Tag'});
    for (let tick=0; tick<=4; tick++) {
        const y = bottom-plotHeight*tick/4;
        result.append(svg('line',{x1:left,x2:width-14,y1:y,y2:y,class:'usage-grid'}),
            svg('text',{x:left-7,y:y+4,'text-anchor':'end',class:'usage-axis'},n(ceiling*tick/4)));
    }
    days.forEach((day,index) => {
        const x = left+step*(index+.5);
        const spent = day.spent/ceiling*plotHeight;
        const estimate = day.estimate/ceiling*plotHeight;
        const group = svg('g',{});
        group.append(svg('title',{},`${dayName(day.date)} · ${n(day.spent)} gemeldet · ${n(day.estimate)} geschätzt`));
        if (spent>0) group.append(svg('rect',{x:x-barWidth/2,y:bottom-spent,width:barWidth,height:spent,class:'usage-spent'}));
        if (estimate>0) group.append(svg('rect',{x:x-barWidth/2,y:bottom-spent-estimate,width:barWidth,height:estimate,class:'usage-estimate'}));
        if (day.jobs>0 && spent+estimate===0) group.append(svg('circle',{cx:x,cy:bottom-3,r:2,class:'usage-unknown'}));
        result.append(group);
        const gap = Math.max(1, Math.ceil(days.length/7));
        if (index % gap === 0 || (index === days.length-1 && index % gap >= gap/2)) {
            result.append(svg('text',{x,y:bottom+20,'text-anchor':'middle',class:'usage-axis'},dayName(day.date)));
        }
    });
    return result;
}

export function paintUsage(data) {
    const {total,days,models} = data;
    const cards = [
        ['Gemeldet', total.known ? n(total.spent)+' Credits' : '–', n(total.known)+(total.known===1 ? ' Auftrag' : ' Aufträge')+' mit gemeldeten Kosten'],
        ['Nur geschätzt', total.estimated ? '≈ '+n(total.estimate)+' Credits' : '–', n(total.estimated)+(total.estimated===1 ? ' Auftrag' : ' Aufträge')+' ohne bestätigte Kosten'],
        ['Aufträge', n(total.jobs), total.done+' fertig · '+total.failed+' fehlgeschlagen · '+total.open+' offen'],
        ['Kosten unbekannt', n(total.unknown), 'Aufträge ohne Preisangabe'],
    ];
    byId('usage-totals').replaceChildren(...cards.map(([label,value,detail]) => {
        const card = element('div');
        const dd = element('dd',value);
        dd.append(element('small',detail));
        card.append(element('dt',label),dd);
        return card;
    }));
    byId('usage-chart').replaceChildren(total.jobs ? dailyChart(days) : element('p','Keine Studio-Aufträge im ausgewählten Zeitraum.'));
    const values = row => [row.jobs, row.known ? n(row.spent) : '–', row.estimated ? n(row.estimate) : '–', row.unknown];
    const headings = ['Aufträge','Gemeldet (Credits)','Geschätzt (Credits)','Kosten unbekannt'];
    byId('usage-days-table').replaceChildren(table(['Datum',...headings],days.map(row => [dayName(row.date),...values(row)])));
    byId('usage-models').replaceChildren(models.length
        ? table(['Modell',...headings],models.map(row => [row.name,...values(row)]))
        : element('p','Noch kein Modell im ausgewählten Zeitraum genutzt.'));
}
