import java.io.*;

public class SaveLoad {
    // IMPROVEMENT: original version only wrote the "Player Class" line
    // for Mage, so a saved Warrior produced a file that could never
    // load. Both classes are now saved and loaded, including their
    // class-specific stat (strength or mana).
    public void saveGame(Player player) {
        try (FileWriter writer = new FileWriter("savegame.txt")) {
            writer.write("Player Name: " + player.getName() + "\n");
            writer.write("Player Health: " + player.getHealth() + "\n");
            writer.write("Player Position: " + player.getPosition() + "\n");
            if (player instanceof Mage mage) {
                writer.write("Player Class: Mage\n");
                writer.write("Stat: " + mage.getMana() + "\n");
            } else if (player instanceof Warrior warrior) {
                writer.write("Player Class: Warrior\n");
                writer.write("Stat: " + warrior.getStrength() + "\n");
            }
        } catch (IOException e) {
            System.out.println("An error occurred while saving the game. Please try again.");
        }
    }

    public Player loadGame() {
        try (BufferedReader reader = new BufferedReader(new FileReader("savegame.txt"))) {
            String name = reader.readLine().split(": ")[1];
            int health = Integer.parseInt(reader.readLine().split(": ")[1]);
            int position = Integer.parseInt(reader.readLine().split(": ")[1]);
            String playerClass = reader.readLine().split(": ")[1];
            int stat = Integer.parseInt(reader.readLine().split(": ")[1]);

            Player player;
            if (playerClass.equals("Mage")) {
                player = new Mage(name, stat);
            } else if (playerClass.equals("Warrior")) {
                player = new Warrior(name, stat);
            } else {
                System.out.println("Error: Player class not recognized.");
                return null;
            }

            player.setHealth(health);
            player.setPosition(position);
            return player;
        } catch (IOException | NumberFormatException | NullPointerException
                 | ArrayIndexOutOfBoundsException e) {
            System.out.println("Could not load a saved game.");
            return null;
        }
    }
}
