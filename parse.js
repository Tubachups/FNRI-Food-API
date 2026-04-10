const fs = require('fs');
const cheerio = require('cheerio');

const html = fs.readFileSync('data.html', 'utf-8');
const $ = cheerio.load(html);

const allFoods = [];

$('.modal').each((i, modal) => {
    const rawId = $(modal).attr('id');
    if (!rawId) return;

    const foodId = rawId.replace('_data', '');
    const foodName = $(modal).find('.modal-body h3').text().trim();
    if (!foodName) return;

    const nutrition = {};

    $(modal).find('.tab-content .tab-pane').each((j, pane) => {
        $(pane).find('.list-group-item.row:not(.active)').each((k, row) => {
            const nutrientNameNode = $(row).find('.col-md-9');
            const nutrientValueNode = $(row).find('.col-md-3 strong');

            if (nutrientNameNode.length > 0 && nutrientValueNode.length > 0) {
                const nutrientName = nutrientNameNode.text().replace(/\s+/g, ' ').trim();
                const nutrientValue = nutrientValueNode.text().trim();
                
                if (nutrientName && nutrientValue) {
                    nutrition[nutrientName] = nutrientValue;
                }
            }
        });
    });

    allFoods.push({
        food_id: foodId,
        food_name: foodName,
        nutrition_breakdown: nutrition
    });
});

fs.writeFileSync('output.json', JSON.stringify(allFoods, null, 2));
console.log('Successfully saved to output.json');