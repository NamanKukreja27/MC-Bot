const { 
  Client, GatewayIntentBits, 
  SlashCommandBuilder, Routes, REST, 
  PermissionFlagsBits, ChannelType,
  ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder 
} = require('discord.js');

const fs = require('fs');
const config = require('./config.json');

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

// ===== SAFE REPLY FUNCTION =====
async function safeReply(interaction, data) {
  try {
    if (interaction.replied || interaction.deferred) {
      return await interaction.followUp(data);
    } else {
      return await interaction.reply(data);
    }
  } catch (err) {
    console.error("Reply Error:", err);
  }
}

// ===== READY =====
client.once('ready', () => {
  console.log(`🔥 Logged in as ${client.user.tag}`);
});

// ===== INTERACTIONS =====
client.on('interactionCreate', async interaction => {

  // ===== SLASH COMMANDS =====
  if (interaction.isChatInputCommand()) {

    // ===== PANEL =====
    if (interaction.commandName === 'panel') {

      await interaction.deferReply();

      const embed = new EmbedBuilder()
        .setTitle("🎁 MC ALT GENERATOR")
        .setDescription("Click below to claim your Minecraft account.\n\n⚡ Instant Delivery\n🔒 Secure System\n📦 Limited Stock")
        .setColor(0x00ffcc);

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('claim_alt')
          .setLabel('🎮 Claim MC Alt')
          .setStyle(ButtonStyle.Success),

        new ButtonBuilder()
          .setCustomId('open_ticket')
          .setLabel('🎟️ Support Ticket')
          .setStyle(ButtonStyle.Secondary)
      );

      await interaction.editReply({
        embeds: [embed],
        components: [row]
      });
    }

    // ===== STOCK =====
    if (interaction.commandName === 'stock') {

      await interaction.deferReply({ ephemeral: true });

      let accounts = fs.readFileSync('accounts.txt', 'utf-8')
        .split('\n').filter(a => a);

      await interaction.editReply({
        content: `📦 Stock: ${accounts.length}`
      });
    }

    // ===== STATUS =====
    if (interaction.commandName === 'status') {

      await interaction.deferReply();

      let accounts = fs.readFileSync('accounts.txt', 'utf-8')
        .split('\n').filter(a => a);

      let claimed = JSON.parse(fs.readFileSync('claimed.json'));

      const embed = new EmbedBuilder()
        .setTitle("📊 MC ALT STATUS")
        .setColor(0x00ffcc)
        .setDescription(
          `📦 Stock: ${accounts.length}\n👥 Users: ${Object.keys(claimed).length}\n🟢 Status: Online`
        );

      await interaction.editReply({ embeds: [embed] });
    }
  }

  // ===== BUTTONS =====
  if (interaction.isButton()) {

    // ===== CLAIM ALT =====
    if (interaction.customId === 'claim_alt') {

      let cooldown = JSON.parse(fs.readFileSync('cooldown.json'));
      const now = Date.now();

      if (cooldown[interaction.user.id]) {
        const diff = now - cooldown[interaction.user.id];

        if (diff < 86400000) {
          const hours = Math.ceil((86400000 - diff) / 3600000);

          return safeReply(interaction, {
            content: `⏳ Wait ${hours} hour(s) before claiming again`,
            ephemeral: true
          });
        }
      }

      let accounts = fs.readFileSync('accounts.txt', 'utf-8')
        .split('\n').filter(a => a);

      if (accounts.length === 0) {
        return safeReply(interaction, { content: "❌ Out of stock!", ephemeral: true });
      }

      let account = accounts.shift();
      fs.writeFileSync('accounts.txt', accounts.join('\n'));

      cooldown[interaction.user.id] = now;
      fs.writeFileSync('cooldown.json', JSON.stringify(cooldown, null, 2));

      let claimed = JSON.parse(fs.readFileSync('claimed.json'));
      claimed[interaction.user.id] = account;
      fs.writeFileSync('claimed.json', JSON.stringify(claimed, null, 2));

      try {
        await interaction.user.send(`🎮 Your MC Account:\n\`\`\`\n${account}\n\`\`\``);
      } catch {
        return safeReply(interaction, { content: "❌ Enable DMs!", ephemeral: true });
      }

      let log = interaction.guild.channels.cache.get(config.logChannelId);
      if (log) log.send(`📥 ${interaction.user.tag} claimed: ${account}`);

      safeReply(interaction, { content: "✅ Account sent in DMs!", ephemeral: true });
    }

    // ===== OPEN TICKET =====
    if (interaction.customId === 'open_ticket') {

      const channel = await interaction.guild.channels.create({
        name: `ticket-${interaction.user.username}`,
        type: ChannelType.GuildText,
        parent: config.categoryId,
        permissionOverwrites: [
          {
            id: interaction.guild.id,
            deny: [PermissionFlagsBits.ViewChannel]
          },
          {
            id: interaction.user.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages]
          }
        ]
      });

      const closeBtn = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('close_ticket')
          .setLabel('🔒 Close Ticket')
          .setStyle(ButtonStyle.Danger)
      );

      channel.send({
        content: `🎟️ ${interaction.user} welcome!`,
        components: [closeBtn]
      });

      safeReply(interaction, {
        content: `✅ Ticket created: ${channel}`,
        ephemeral: true
      });
    }

    // ===== CLOSE TICKET =====
    if (interaction.customId === 'close_ticket') {
      await safeReply(interaction, { content: "🔒 Closing ticket...", ephemeral: true });
      setTimeout(() => interaction.channel.delete(), 3000);
    }
  }
});

// ===== REGISTER COMMANDS =====
const commands = [
  new SlashCommandBuilder().setName('panel').setDescription('Show panel'),
  new SlashCommandBuilder().setName('stock').setDescription('Check stock'),
  new SlashCommandBuilder().setName('status').setDescription('Check status')
].map(c => c.toJSON());

const rest = new REST({ version: '10' }).setToken(config.token);

(async () => {
  await rest.put(
    Routes.applicationGuildCommands(config.clientId, config.guildId),
    { body: commands }
  );
})();

// ===== ERROR HANDLING =====
process.on('unhandledRejection', console.error);
process.on('uncaughtException', console.error);

// ===== LOGIN =====
client.login(config.token);