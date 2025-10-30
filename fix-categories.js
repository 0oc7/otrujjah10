const fs = require('fs');
const path = require('path');

// List of category files to fix
const categoryFiles = [
    'aris.html',
    'arosa.html', 
    'gifts.html',
    'mens.html',
    'monaspa.html',
    'occasions.html',
    'summer.html',
    'winter.html'
];

const clientDir = path.join(__dirname, 'client');

categoryFiles.forEach(file => {
    const filePath = path.join(clientDir, file);
    
    if (!fs.existsSync(filePath)) {
        console.log(`❌ File not found: ${file}`);
        return;
    }
    
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Remove excessive "otrujjah" repetitions
    content = content.replace(/- متجر otrujjah"/g, '"');
    content = content.replace(/otrujjah - </g, 'otrujjah</');
    content = content.replace(/لماذا تختار otrujjah/g, 'لماذا تختارنا');
    content = content.replace(/جميع منتجات otrujjah/g, 'جميع منتجاتنا');
    content = content.replace(/من otrujjah إلى/g, 'إلى');
    content = content.replace(/ضمان otrujjah/g, 'ضمان');
    content = content.replace(/فريق دعم otrujjah/g, 'فريق دعم');
    content = content.replace(/الأسئلة الشائعة عن otrujjah/g, 'الأسئلة الشائعة');
    content = content.replace(/في otrujjah؟/g, '؟');
    content = content.replace(/من otrujjah /g, '');
    content = content.replace(/شحن otrujjah/g, 'الشحن');
    content = content.replace(/عطور otrujjah/g, 'عطورنا');
    content = content.replace(/، otrujjah /g, '، ');
    content = content.replace(/تواصل مع otrujjah/g, 'تواصل معنا');
    content = content.replace(/داخل قسم [^<]+<\/p>/g, '</p>');
    
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`✅ Fixed: ${file}`);
});

console.log('\n🎉 All category files have been cleaned!');
