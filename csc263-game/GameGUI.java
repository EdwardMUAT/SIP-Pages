import java.awt.*;
import java.util.Random;
import javax.swing.*;

public class GameGUI {
    private static Player player;
    private static Enemy enemy;
    private static JTextArea dialogueArea;
    private static JButton moveForwardButton;
    private static JButton restButton;
    private static JButton attackButton;
    private static JButton defendButton;
    private static JButton exitButton;
    private static JButton startGameButton;
    private static JButton loadGameButton;
    private static JButton warriorButton;
    private static JButton mageButton;

    public static void main(String[] args) {
        SwingUtilities.invokeLater(GameGUI::createAndShowGUI);
    }

    private static void createAndShowGUI() {
        JFrame frame = new JFrame("Game Interface");
        frame.setSize(600, 400);
        frame.setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        frame.setLayout(new BorderLayout());

        JPanel buttonPanel = new JPanel();
        buttonPanel.setLayout(new GridLayout(3, 3, 10, 10));

        // Text area for dialogue
        dialogueArea = new JTextArea();
        dialogueArea.setEditable(false);
        dialogueArea.setFont(new Font("Arial", Font.PLAIN, 16));
        dialogueArea.setBackground(new Color(240, 240, 240));
        JScrollPane scrollPane = new JScrollPane(dialogueArea);
        frame.add(scrollPane, BorderLayout.CENTER);

        // Buttons
        startGameButton = createButton("Start Game", Color.LIGHT_GRAY);
        loadGameButton = createButton("Load Game", Color.LIGHT_GRAY);
        exitButton = createButton("Exit", Color.LIGHT_GRAY);
        warriorButton = createButton("Warrior", Color.GREEN);
        mageButton = createButton("Mage", Color.MAGENTA);
        moveForwardButton = createButton("Move Forward", Color.YELLOW);
        restButton = createButton("Rest", Color.LIGHT_GRAY);
        attackButton = createButton("Attack", Color.RED);
        defendButton = createButton("Defend", Color.BLUE);

        buttonPanel.add(startGameButton);
        buttonPanel.add(loadGameButton);
        buttonPanel.add(exitButton);
        buttonPanel.add(warriorButton);
        buttonPanel.add(mageButton);
        buttonPanel.add(moveForwardButton);
        buttonPanel.add(restButton);
        buttonPanel.add(attackButton);
        buttonPanel.add(defendButton);

        frame.add(buttonPanel, BorderLayout.SOUTH);

        frame.setVisible(true);

        // Initial setup
        showMainMenu();
    }

    private static JButton createButton(String text, Color color) {
        JButton button = new JButton(text);
        button.setFont(new Font("Arial", Font.BOLD, 14));
        button.setBackground(color);
        button.setOpaque(true);
        button.setBorderPainted(false);
        button.setFocusPainted(false);
        button.setPreferredSize(new Dimension(150, 50));

        button.addActionListener(e -> handleButtonAction(text));
        button.setActionCommand(text);

        return button;
    }

    private static void handleButtonAction(String action) {
        switch (action) {
            case "Start Game" -> showCharacterSelection();
            case "Load Game" -> loadGame();
            case "Exit" -> {
                // IMPROVEMENT: exiting mid-game offers to save first
                if (player != null) {
                    int choice = JOptionPane.showConfirmDialog(null,
                            "Save before exiting?", "Exit", JOptionPane.YES_NO_OPTION);
                    if (choice == JOptionPane.YES_OPTION) {
                        new SaveLoad().saveGame(player);
                    }
                }
                System.exit(0);
            }
            case "Warrior" -> startGame("Warrior");
            case "Mage" -> startGame("Mage");
            case "Move Forward" -> moveForward();
            case "Rest" -> rest();
            case "Attack" -> attack();
            case "Defend" -> defend();
        }
    }

    private static void showMainMenu() {
        dialogueArea.setText("1. Start Game\n2. Load Game\n3. Exit");
        setButtonsVisibility(true, false, false, false, false);
    }

    private static void showCharacterSelection() {
        dialogueArea.setText("Choose your class:\n1. Warrior\n2. Mage");
        setButtonsVisibility(false, true, true, false, false);
    }

    private static void startGame(String className) {
        // IMPROVEMENT: the GUI now creates real Warrior and Mage objects
        // from the OOP hierarchy instead of a simplified stand-in class
        String name = JOptionPane.showInputDialog(null, "Enter your character's name:", "Hero");
        if (name == null || name.isBlank()) {
            name = "Hero";
        }
        if (className.equals("Warrior")) {
            player = new Warrior(name, 15);
        } else {
            player = new Mage(name, 40);
        }
        showGameControls();
    }

    private static void showGameControls() {
        String className = (player instanceof Warrior) ? "Warrior" : "Mage";
        dialogueArea.setText("Starting adventure for " + player.getName()
                + " the " + className + "...\nHealth: " + player.getHealth()
                + "\nCurrent Location: " + player.getPosition());
        setButtonsVisibility(false, false, false, true, true);
    }

    private static void setButtonsVisibility(boolean start, boolean warrior, boolean mage, boolean exit, boolean gameControls) {
        startGameButton.setVisible(start);
        loadGameButton.setVisible(start);
        exitButton.setVisible(exit);
        warriorButton.setVisible(warrior);
        mageButton.setVisible(mage);
        moveForwardButton.setVisible(gameControls);
        restButton.setVisible(gameControls);
        attackButton.setVisible(gameControls);
        defendButton.setVisible(gameControls);
    }

    private static void loadGame() {
        // IMPROVEMENT: loading is now implemented through SaveLoad,
        // which restores both Warrior and Mage characters
        Player loaded = new SaveLoad().loadGame();
        if (loaded == null) {
            dialogueArea.setText("No saved game found.\n\n1. Start Game\n2. Load Game\n3. Exit");
            return;
        }
        player = loaded;
        dialogueArea.setText("Welcome back, " + player.getName() + "!");
        showGameControls();
    }

    private static void moveForward() {
        player.move(1);
        dialogueArea.append("\n" + player.getName() + " moves to position " + player.getPosition() + ".");
        encounterMonster();
    }

    private static void rest() {
        player.restoreHealth(20);
        dialogueArea.append("\n" + player.getName() + " rests and recovers health. Health: " + player.getHealth());
    }

    private static void attack() {
        if (enemy == null) {
            dialogueArea.append("\nThere is nothing to attack.");
            return;
        }
        // IMPROVEMENT: damage is now polymorphic. attackDamage() runs
        // Warrior or Mage logic, and enemy.attack() runs Wolf or Goblin
        // logic, all through base-class references
        int playerDamage = player.attackDamage();
        enemy.takeDamage(playerDamage);
        dialogueArea.append("\n" + player.getName() + " hits the " + enemy.getName()
                + " for " + playerDamage + "! (" + enemy.getName() + " health: " + enemy.getHealth() + ")");

        if (enemy.isDefeated()) {
            victory();
            return;
        }

        if (defending) {
            dialogueArea.append("\nYou block the " + enemy.getName() + "'s attack!");
            defending = false;
        } else {
            int enemyDamage = enemy.attack(player);
            dialogueArea.append("\nThe " + enemy.getName() + " strikes back for " + enemyDamage
                    + "! (Your health: " + player.getHealth() + ")");
            if (player.getHealth() <= 0) {
                defeat();
            }
        }
    }

    private static void defend() {
        defending = true;
        dialogueArea.append("\nPlayer defends against the enemy attack.");
    }

    private static void encounterMonster() {
        dialogueArea.append("\nAn encounter happened!\n");
        setButtonsVisibility(false, false, false, true, true);
        moveForwardButton.setVisible(false);
        restButton.setVisible(false);
        attackButton.setVisible(true);
        defendButton.setVisible(true);
        
        // IMPROVEMENT: spawns real Wolf or Goblin objects through the
        // abstract Enemy reference
        enemy = new Random().nextBoolean() ? new Goblin() : new Wolf();
        dialogueArea.append("A wild " + enemy.getName() + " appears! (" + enemy.getName()
                + " health: " + enemy.getHealth() + ")");
    }

    private static void victory() {
        dialogueArea.append("\nYou have defeated the " + enemy.getName() + "!");
        enemy = null;
        setButtonsVisibility(false, false, false, true, true);
        JOptionPane.showMessageDialog(null, "Congratulations! You have brought peace to the land.");
    }

    // IMPROVEMENT: the game now handles losing. Previously the player's
    // health could hit zero with no consequence
    private static void defeat() {
        JOptionPane.showMessageDialog(null, player.getName() + " has fallen in battle...");
        player = null;
        enemy = null;
        showMainMenu();
    }


    // To track defense status
    private static boolean defending = false;
}
