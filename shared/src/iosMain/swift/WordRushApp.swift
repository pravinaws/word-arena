import SwiftUI

/// Native SwiftUI starter shell for iOS.
/// Link the compiled Kotlin Multiplatform XCFramework from `shared/` in Xcode
/// to share DTOs (`PlayerSummary`, `ArenaQuestionPayload`, `ClientWordHelper`).
struct WordRushArenaRootView: View {
    @State private var roomCode: String = ""

    var body: some View {
        ZStack {
            Color(red: 0.024, green: 0.035, blue: 0.078).ignoresSafeArea()

            VStack(spacing: 20) {
                Text("WORD RUSH ARENA")
                    .font(.system(size: 28, weight: .black, design: .rounded))
                    .foregroundColor(Color(red: 0.0, green: 0.96, blue: 1.0))

                Text("Free-to-Play Neon Word Battles • Virtual Coins & XP")
                    .font(.caption)
                    .foregroundColor(.gray)

                TextField("Enter Room Code", text: $roomCode)
                    .textFieldStyle(.roundedBorder)
                    .padding(.horizontal, 28)

                Button(action: {
                    // Connect via Socket.IO Swift client to NestJS backend
                }) {
                    Text("ENTER MULTIPLAYER ARENA")
                        .fontWeight(.bold)
                        .frame(maxWidth: .infinity)
                        .padding()
                        .background(Color(red: 1.0, green: 0.18, blue: 0.59))
                        .foregroundColor(.white)
                        .cornerRadius(14)
                }
                .padding(.horizontal, 28)
            }
        }
    }
}
