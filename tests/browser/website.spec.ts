import { test, expect } from '@playwright/test';
const field=(value='',quote=value)=>({value,quote});
const extracted={url:'https://example.com/',data:{name:field('Acme Notes'),description:field('A collaborative notebook for small teams.'),audience:field('Small teams'),features:[field('Share notebooks')],cta:field('Start free'),ctaUrl:field()},_usage:{tokens:100}};

test('review and apply only selected fields, preserving manual inputs',async({page})=>{
 await page.route('**/api/brief/from-website',route=>route.fulfill({json:extracted}));
 await page.goto('/new');
 await page.getByRole('textbox',{name:'Product name',exact:true}).fill('My product');
 await page.getByRole('textbox',{name:'What is it and who is it for?'}).fill('My own description of this product.');
 await page.getByRole('textbox',{name:'README or extra notes'}).fill('My original notes');
 await page.getByLabel('Website URL',{exact:true}).fill('https://example.com/');
 await page.getByRole('button',{name:'Generate from website',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Review website information'})).toBeVisible();
 await expect(page.getByText('Source quote: “Acme Notes”')).toBeVisible();
 await expect(page.getByRole('button',{name:'Apply selected fields'})).toBeDisabled();
 await expect(page.getByRole('checkbox',{name:/Product name/})).not.toBeChecked();
 await expect(page.getByRole('checkbox',{name:'CTA link',exact:true})).toBeDisabled();
 await page.getByRole('checkbox',{name:'Description — replaces existing entry',exact:true}).check();
 await page.getByRole('checkbox',{name:'Features (append to notes)',exact:true}).check();
 await page.getByRole('checkbox',{name:'Audience',exact:true}).check();
 await page.getByRole('checkbox',{name:'Call to action',exact:true}).check();
 await page.getByRole('checkbox',{name:'Source website URL',exact:true}).check();
 await page.getByRole('button',{name:'Apply selected fields'}).click();
 await expect(page.getByRole('textbox',{name:'Product name',exact:true})).toHaveValue('My product');
 await expect(page.getByRole('textbox',{name:'What is it and who is it for?'})).toHaveValue(extracted.data.description.value);
 await expect(page.getByRole('textbox',{name:'README or extra notes'})).toHaveValue(/My original notes\n\nWebsite source: https:\/\/example.com\//);
 await expect(page.getByRole('textbox',{name:'Public URL (optional)'})).toHaveValue(extracted.url);
 await page.getByRole('button',{name:'Continue',exact:true}).click();
 await expect(page.getByRole('textbox',{name:'Call to action',exact:true})).toHaveValue('Start free');
 await expect(page.getByRole('textbox',{name:'Campaign objective',exact:true})).toHaveValue('');
 await page.getByRole('textbox',{name:'Campaign objective',exact:true}).fill('Build awareness');
 await page.getByRole('button',{name:'Continue',exact:true}).click();
 await expect(page.getByRole('textbox',{name:'Audience',exact:true})).toHaveValue('Small teams');
});

test('missing key leaves manual entry available',async({page})=>{
 await page.route('**/api/brief/from-website',route=>route.fulfill({status:503,json:{error:'Add a valid OPENAI_API_KEY to generate from a website.'}}));
 await page.goto('/new');await page.getByLabel('Website URL',{exact:true}).fill('https://example.com/');
 await page.getByRole('button',{name:'Generate from website',exact:true}).click();
 await expect(page.getByRole('region',{name:'Generate from website',exact:true}).getByRole('alert')).toContainText('OPENAI_API_KEY');
 await expect(page.getByRole('region',{name:'Generate from website',exact:true}).getByRole('alert')).toContainText('fill in the form below');
 await page.getByRole('textbox',{name:'Product name',exact:true}).fill('Manual product');
 await page.getByRole('textbox',{name:'What is it and who is it for?'}).fill('A manually entered product description.');
 await page.getByRole('button',{name:'Continue',exact:true}).click();
 await expect(page.getByRole('textbox',{name:'Campaign objective',exact:true})).toBeVisible();
});

test('inaccessible website shows retry, then a fresh preview',async({page})=>{
 let count=0;
 await page.route('**/api/brief/from-website',route=>++count===1?route.fulfill({status:400,json:{error:'Source request timed out.'}}):route.fulfill({json:extracted}));
 await page.goto('/new');await page.getByLabel('Website URL',{exact:true}).fill('https://example.com/');
 await page.getByRole('button',{name:'Generate from website',exact:true}).click();
 await expect(page.getByRole('region',{name:'Generate from website',exact:true}).getByRole('alert')).toContainText('timed out');
 await page.getByRole('button',{name:'Retry generation',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Review website information'})).toBeVisible();
 await expect(page.getByRole('region',{name:'Generate from website',exact:true}).getByRole('alert')).toHaveCount(0);
 await page.getByLabel('Website URL',{exact:true}).fill('https://other.example/');
 await expect(page.getByRole('heading',{name:'Review website information'})).toHaveCount(0);
});

test('generation displays loading state and prevents duplicate requests',async({page})=>{
 let release!:()=>void;
 const pending=new Promise<void>(resolve=>{release=resolve;});
 await page.route('**/api/brief/from-website',async route=>{await pending;await route.fulfill({json:extracted});});
 await page.goto('/new');await page.getByLabel('Website URL',{exact:true}).fill('https://example.com/');
 await page.getByRole('button',{name:'Generate from website',exact:true}).click();
 await expect(page.getByRole('button',{name:'Reading website…',exact:true})).toBeDisabled();
 await expect(page.getByLabel('Website URL',{exact:true})).toBeDisabled();
 await expect(page.getByRole('status')).toContainText('Fetching the page');
 release();await expect(page.getByRole('heading',{name:'Review website information'})).toBeVisible();
});
