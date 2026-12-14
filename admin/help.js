/* Short help for the owner */
A.add('help', 'Help', async function (root) {
  var h = A.h;
  function part(title, lines) { return h('details', { class: 'box' }, h('summary', {}, title), h('ul', { style: 'list-style:disc;padding-left:1.2rem' }, lines.map(function (l) { return h('li', { style: 'margin-top:.4rem' }, l); }))); }
  root.append(h('h1', {}, 'Help'),
    part('A new customer wrote to me', ['Open Enquiries. Tap Call or WhatsApp.', 'Change Status to Called, pick a follow-up date, and tap Save.', 'On that date the customer moves to the top under Follow up today.']),
    part('Add a finished project', ['Open Projects and tap Add a project. Type only the area, never the house address. Ask the customer before you show their home.', 'Tap Add photos. Your phone offers the camera or the gallery.', 'Mark one photo Before and one After to get a slider.', 'Tap Show on website. Make Featured puts it on the Home page.']),
    part('Make the Estimate page show prices', ['Open Rates. Add your items with Base, Medium and Premium prices.', 'Choose the room in Estimate room. Every item for that room is added up.', 'Until a room has prices, visitors are sent to your WhatsApp instead.']),
    part('Send a quotation', ['Open Quotations, tap New quotation and add items.', 'Tap Save and print. In the print screen choose Save as PDF.', 'Tap WhatsApp to send a summary, then attach the PDF yourself.']),
    part('Change words, phone number or hours', ['Open Content. Boxes marked To fill in are waiting for you.', 'You can correct the Telugu there too.', 'Changes appear on the website within a minute.']),
    part('Add your Google, Facebook and Instagram links', ['Open Content, then Your pages online.', 'For Google: open your Business Profile on Google, tap Ask for reviews, copy the link and paste it here.', 'Paste each page address and press Save. Its button on the website starts working.']),
    part('Once a month', ['Open Backup and login and tap Download backup. The free plan keeps no backup of its own.', 'Keep the file safe. It has customer phone numbers.']),
    part('I forgot my password', ['On the login screen type your email and tap I forgot my password. Check spam too.', 'The free plan sends at most 2 of these emails an hour.']),
    part('I want a different login email', ['First sign in at supabase.com, open your organization, then Team, and invite the new email. Accept the invitation from that email.', 'Then change it in Backup and login. Without the first step, the free plan will not send the confirmation.']),
    part('The website says it cannot send', ['Visitors are offered WhatsApp instead, so you do not lose them.', 'Sign in at supabase.com. If the project says Paused, tap Restore.']));
});
