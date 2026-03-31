const fs = require('fs');
const path = require('path');
const PizZip = require('pizzip');

function generateFromTemplate(templatePath, outputPath, data) {
  const content = fs.readFileSync(templatePath, 'binary');
  const zip = new PizZip(content);
  const docXml = zip.file('word/document.xml');
  let xml = docXml.asText();

  Object.entries(data).forEach(([key, value]) => {
    const placeholder = `&lt;&lt;${key}&gt;&gt;`;
    xml = xml.split(placeholder).join(value);
  });

  zip.file('word/document.xml', xml);
  const buf = zip.generate({ type: 'nodebuffer' });
  fs.writeFileSync(outputPath, buf);
  return outputPath;
}

const templatePath = path.join(__dirname, 'templates', 'sow-template.docx');
const outputPath = path.join(__dirname, 'output', 'generated-sow.docx');

fs.mkdirSync(path.join(__dirname, 'output'), { recursive: true });

const projectData = {
  Company: 'Acme Corporation',
  'Pursuit.Title': 'Cloud Infrastructure Migration',
  'Due Date': '30 April 2026'
};

const result = generateFromTemplate(templatePath, outputPath, projectData);
console.log('Generated:', result);
