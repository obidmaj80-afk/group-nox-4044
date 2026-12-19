const { Client, Events, GatewayIntentBits, SlashCommandBuilder } = require('discord.js');
const fs = require('fs'), path = require('path'), crypto = require('crypto');

// البوت يشتغل مع الموقع، وينشر الأدوات مباشرة في نفس الملفات
module.exports = ({ E, UP, load, save, IMG }) => {
  const client = new Client({ intents: [GatewayIntentBits.Guilds] });
  const cmd = new SlashCommandBuilder().setName('tool').setDescription('انشر أداة في الموقع').setDMPermission(false)
    .addAttachmentOption(o => o.setName('file').setDescription('ملف الأداة').setRequired(true))
    .addStringOption(o => o.setName('name').setDescription('اسم الأداة'))
    .addStringOption(o => o.setName('bio').setDescription('البايو'))
    .addAttachmentOption(o => o.setName('image').setDescription('صورة الأداة'));

  client.once(Events.ClientReady, async () => {
    await client.application.commands.set([cmd.toJSON()], E.GUILD_ID);
    console.log('البوت جاهز: ' + client.user.tag);
  });
  client.on('error', console.error);

  const get = async a => {
    const r = await fetch(a.url);
    if (!r.ok) throw new Error('ما قدرت أنزل ' + a.name);
    return Buffer.from(await r.arrayBuffer());
  };
  client.on(Events.InteractionCreate, async i => {
    if (!i.isChatInputCommand() || i.commandName !== 'tool') return;
    if (i.user.id !== E.OWNER_ID) return i.reply({ content: 'هذا الأمر للمالك بس.', flags: 64 });
    await i.deferReply({ flags: 64 });
    try {
      const f = i.options.getAttachment('file'), im = i.options.getAttachment('image');
      if (f.size > 100 * 1024 * 1024) throw new Error('الملف أكبر من 100 ميجا');
      const id = crypto.randomBytes(16).toString('hex');
      fs.writeFileSync(path.join(UP, id), await get(f));
      const ext = im ? path.extname(im.name).toLowerCase() : '';
      const img = IMG[ext] ? ext : '';
      if (img) fs.writeFileSync(path.join(UP, id + img), await get(im));
      const name = i.options.getString('name') || f.name.replace(/\.[^.]+$/, '');
      const tools = load();
      tools.unshift({ id, name, desc: i.options.getString('bio') || '', file: f.name, img });
      save(tools);
      await i.editReply('تم نشر الأداة **' + name + '**\n' + E.BASE_URL + '/#tools');
    } catch (e) { await i.editReply('ما انرفعت: ' + e.message); }
  });
  client.login(E.BOT_TOKEN);
};
