import { dateOnly, money, totalQuote } from './data'

export async function downloadQuote(quote, order) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF()
  const ink = '#14243C'
  const blue = '#1858D4'
  const muted = '#50627C'
  const white = '#FFFFFF'
  const safe = text => String(text ?? '').replace(/[^\x20-\xFF\n]/g, ' ')
  const label = (text, x, y) => {
    doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(muted).text(text, x, y)
  }
  const body = (text, x, y) => {
    doc.setFont('helvetica', 'normal').setFontSize(11).setTextColor(ink).text(safe(text), x, y)
  }

  doc.setProperties({ title: `Orçamento ${quote.code} | Drone Place`, author: 'Drone Place', subject: 'Orçamento de assistência DJI' })
  doc.setFillColor(ink).rect(0, 0, 210, 52, 'F')
  doc.setFillColor(blue).rect(0, 52, 210, 2, 'F')
  doc.setFont('helvetica', 'bold').setFontSize(22).setTextColor(white).text('DRONE PLACE', 16, 23)
  doc.setFont('helvetica', 'normal').setFontSize(11).setTextColor('#CBD9F2').text('Assistência especializada DJI', 16, 33)
  doc.setFont('helvetica', 'bold').setFontSize(15).setTextColor(white).text('ORÇAMENTO', 194, 23, { align: 'right' })
  doc.setFontSize(10).setTextColor('#CBD9F2').text(quote.code, 194, 33, { align: 'right' })

  label('CLIENTE', 16, 69)
  body(doc.splitTextToSize(safe(order.customer_name), 102), 16, 75)
  label('ORDEM DE SERVIÇO', 139, 69)
  body(order.code, 139, 75)
  label('EQUIPAMENTO', 16, 92)
  body(doc.splitTextToSize(safe(order.model), 102), 16, 98)
  label('VÁLIDO ATÉ', 139, 92)
  body(`${dateOnly(quote.valid_until)} ${quote.valid_until.slice(0, 4)}`, 139, 98)

  autoTable(doc, {
    startY: 110,
    margin: { left: 16, right: 16, top: 16, bottom: 20 },
    head: [['Descrição', 'Qtd.', 'Unitário', 'Subtotal']],
    body: quote.items.map(item => [safe(item.description), String(item.quantity), money(item.unit_cents), money(item.quantity * item.unit_cents)]),
    styles: { font: 'helvetica', cellPadding: 4, fontSize: 10, valign: 'middle', textColor: ink },
    headStyles: { fillColor: blue, textColor: white, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: '#F1F5FB' },
    columnStyles: { 1: { cellWidth: 15, halign: 'center' }, 2: { cellWidth: 30, halign: 'right' }, 3: { cellWidth: 32, halign: 'right' } },
  })

  let y = doc.lastAutoTable.finalY + 10
  if (y > 250) {
    doc.addPage()
    y = 18
  }
  doc.setFillColor('#EDF4FF').roundedRect(112, y - 3, 82, 15, 3, 3, 'F')
  label('TOTAL', 118, y + 6)
  doc.setFont('helvetica', 'bold').setFontSize(15).setTextColor(blue).text(money(totalQuote(quote)), 188, y + 7, { align: 'right' })
  if (quote.terms) {
    y += 24
    if (y > 252) {
      doc.addPage()
      y = 18
    }
    label('CONDIÇÕES', 16, y)
    doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(ink)
    const lines = doc.splitTextToSize(safe(quote.terms), 178)
    y += 7
    for (const line of lines) {
      if (y > 272) {
        doc.addPage()
        y = 18
      }
      doc.text(line, 16, y)
      y += 5
    }
  }

  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page)
    doc.setDrawColor('#DCE5F2').line(16, 280, 194, 280)
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(muted)
    doc.text(`Drone Place  |  ${quote.code}  |  ${order.code}`, 16, 286)
    doc.text(`${page} / ${pages}`, 194, 286, { align: 'right' })
  }
  doc.save(`Drone-Place-${quote.code}.pdf`)
}
